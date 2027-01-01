#!/usr/bin/env node

// The last step of `npm run build`. Writes dist/pages/<route>.html for every
// public address: the built index.html with the page's own tags, structured
// data, words, links and pictures, for readers that do not run JavaScript. Link
// previews and most crawlers besides Google's are such readers.
//
// The words come from the React pages themselves, rendered here once, so they
// cannot differ from what a visitor sees. Also writes the sitemap and the
// .htaccess that serves these files, and what the API needs to write such a page
// for something newer than this build, see server/utils/pages. The Upwork copy
// is never indexed and gets none of it.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import react from '@vitejs/plugin-react';
import { loadEnv, runnerImport } from 'vite';

import facts from '../../server/utils/pages/facts.js';
import tags from '../../server/utils/pages/tags.js';
import { asPost } from '../src/api/postShape.js';
import { articleOf, wordsIn } from '../src/components/blog/body.js';
import { blogOf, FEED, FEED_TITLE } from '../src/components/blog/structured.js';
import { LISTED, labDescription, labPath, labTitle, thingsOf } from '../src/Constants/lab.js';
import { postPath, projectPath, projectTitle, publicRoutes, summarise, withSiteName } from '../src/Constants/routes.js';
import { PROJECT_WORDS, wordsOf } from '../src/Constants/search.js';
import { withoutTags } from '../src/utils/present.js';
import { rewriteRules } from './addresses.mjs';
import { adviceOf, problemsAcross, problemsOf, problemsOfPicture } from './checkPage.mjs';
import { distDirectory, projectDirectory, readCatalogue, SITE_ORIGIN, warn } from './catalogue.mjs';
import { cataloguePlugin } from './cataloguePlugin.mjs';
import { sitemap } from './generate-sitemap.mjs';
import { LOOK, labParts, labPictured, makeShares } from './share.mjs';
import { find, parse, textOf, toStaticHtml } from './staticHtml.mjs';

const {
  articleTags, author, breadcrumb, escapeHtml, headTitle, labGraph, labIsFound, NAME, PERSON_ID, postDescription, postGraph, projectDescription,
  projectGraph, scriptJson, swap, website, written,
} = tags;

const { VITE_API_URL = '', VITE_IS_UPWORK } = loadEnv('production', projectDirectory, 'VITE_');
if (VITE_IS_UPWORK === 'true') {
  // Its robots.txt would lead to the personal site.
  const robots = resolve(distDirectory, 'robots.txt');
  writeFileSync(robots, `${readFileSync(robots, 'utf8').replace(/^Sitemap:.*\n?/gm, '').trim()}\n`);
  console.log('No static pages: the Upwork copy is not indexed.');
  process.exit(0);
}

const NOT_FOUND = '/404';
const today = new Date().toISOString().slice(0, 10);

const problems = [];

const decoded = (value) =>
  value.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const letters = (text) => text.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

// Structured data

const person = {
  '@type': 'Person',
  '@id': PERSON_ID,
  name: NAME,
  url: `${SITE_ORIGIN}/`,
  image: `${SITE_ORIGIN}/Images/About/myPic.webp`,
  jobTitle: 'Software Engineer',
  description: publicRoutes.find(({ id }) => id === 'home').description,
  address: { '@type': 'PostalAddress', addressCountry: 'BD' },
  affiliation: { '@type': 'CollegeOrUniversity', name: 'Khulna University of Engineering & Technology' },
  knowsAbout: [
    'React Native', 'Swift', 'iOS development', 'Pose detection', 'Computer vision',
    'Applied AI', 'TypeScript', 'React', 'Node.js', 'Software engineering',
  ],
};

const GRAPHS = {
  home: ({ changed }) => [
    { '@type': 'ProfilePage', '@id': `${SITE_ORIGIN}/#profile`, url: `${SITE_ORIGIN}/`, dateModified: changed, mainEntity: { '@id': PERSON_ID } },
    person,
    website,
  ],
  projects: () => [
    {
      '@type': 'CollectionPage',
      '@id': `${SITE_ORIGIN}/projects#page`,
      url: `${SITE_ORIGIN}/projects`,
      name: 'Projects',
      isPartOf: { '@id': website['@id'] },
      author,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: catalogue.projects.map((project, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: project.title,
          url: SITE_ORIGIN + projectPath(project),
        })),
      },
    },
    breadcrumb({ name: 'Projects', path: '/projects' }),
  ],
  about: () => [
    { '@type': 'AboutPage', url: `${SITE_ORIGIN}/about-me`, mainEntity: { '@id': PERSON_ID } },
    person,
    breadcrumb({ name: 'About', path: '/about-me' }),
  ],
  contact: () => [
    { '@type': 'ContactPage', url: `${SITE_ORIGIN}/contact`, name: 'Contact', about: { '@id': PERSON_ID } },
    person,
    breadcrumb({ name: 'Contact', path: '/contact' }),
  ],
  codingLab: ({ description }) => [
    {
      '@type': 'CollectionPage',
      '@id': `${SITE_ORIGIN}/coding-lab#page`,
      url: `${SITE_ORIGIN}/coding-lab`,
      name: 'Coding Lab',
      description,
      author,
      isPartOf: { '@id': website['@id'] },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: things.map((thing, index) => ({
          '@type': 'ListItem', position: index + 1, name: thing.name, ...(thing.builtin ? {} : { url: SITE_ORIGIN + labPath(thing) }),
        })),
      },
    },
    breadcrumb({ name: 'Coding Lab', path: '/coding-lab' }),
  ],
  blog: ({ description }) => [blogOf(posts, { site: SITE_ORIGIN, description }), breadcrumb({ name: 'Blog', path: '/blog' })],
};

// Reading the pages

const catalogue = readCatalogue();
problems.push(...catalogue.problems);

const posts = catalogue.posts.map(asPost);
const things = catalogue.lab ? thingsOf(catalogue.lab) : LISTED;

const shares = await makeShares(catalogue, distDirectory);
problems.push(...shares.problems);
const shared = (name, alt) => ({ url: `${SITE_ORIGIN}/share/${name}`, width: 1200, height: 630, alt });
const pictured = (rows, kind, most) => rows.filter((row) => facts.shareOf(kind, row).cover).slice(0, most).map(({ title }) => title);
const beside = (words, shown) => (shown.length ? `${words} Beside it: ${shown.join(', ')}` : words);
const SECTION_ALTS = {
  home: 'Khalid Ahammed, software engineer. His portrait made of dots',
  projects: beside('Here’s what I’ve built.', pictured(catalogue.projects, 'project', 4)),
  about: 'Portrait of Khalid Ahammed, software engineer in Bangladesh',
  blog: beside('What I found out.', pictured(catalogue.posts, 'post', 3)),
  contact: 'A small robot made of dots beside the words How can I help?',
  codingLab: beside('Coding Lab. Small things I made.', labPictured(catalogue.lab).map(({ name }) => name)),
};
const sectionImage = (id) => shared(shares.at(id), SECTION_ALTS[id]);

const { module: rendered } = await runnerImport(resolve(projectDirectory, 'scripts/renderPage.jsx'), {
  root: projectDirectory,
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'no-styles',
      enforce: 'pre',
      resolveId: (id) => (id.endsWith('.css') ? '\0no-styles' : undefined),
      load: (id) => (id === '\0no-styles' ? '' : undefined),
    },
    react(),
    cataloguePlugin({ given: catalogue }),
  ],
});

person.sameAs = rendered.socialLinks.map(({ path }) => path);

/**
 * The first picture of a page, asked for with the page itself. Otherwise the
 * browser learns of it only when the app runs. Not urgent: the app comes first.
 */
const preloads = (tree) => {
  const isFirst = ({ tag, attributes }) => tag === 'img' && attributes.fetchpriority === 'high';
  const [img] = find(tree, isFirst);
  if (!img?.attributes.src) return [];
  const [frame] = find(tree, ({ tag, children }) => tag === 'picture' && children.includes(img));
  const wide = frame?.children.find(({ tag }) => tag === 'source');
  const link = ({ src, srcset, sizes }, media) =>
    `<link rel="preload" as="image"${media ? ` media="${media}"` : ''} href="${src || srcset.split(' ')[0]}"` +
    `${srcset ? ` imagesrcset="${srcset}" imagesizes="${sizes || '100vw'}"` : ''} fetchpriority="low" data-page-only />`;
  return wide
    ? [link(img.attributes, '(max-width: 767.98px)'), link(wide.attributes, wide.attributes.media)]
    : [link(img.attributes)];
};

/** The words of one address. Fails the build when the page stays empty without a browser. */
const read = (path, { post, least = 80 } = {}) => {
  let html;
  let early;
  try {
    const whole = rendered.renderPage(path, post);
    html = toStaticHtml(whole);
    early = preloads(parse(whole));
  } catch (error) {
    throw new Error(`${path} cannot be rendered without a browser: ${error.message}`, { cause: error });
  }
  const tree = parse(html);
  const [main] = [...find(tree, ({ tag }) => tag === 'main'), tree];
  const headings = find(tree, ({ tag }) => tag === 'h1').length;
  if (textOf(main).trim().length < least) throw new Error(`${path} says nothing without a browser`);
  if (headings !== 1) problems.push(`${path} has ${headings} h1 headings instead of one`);
  const images = find(main, ({ tag }) => tag === 'img')
    // Without a description it is decoration, or belongs to another page.
    .filter(({ attributes }) => attributes.alt)
    .map(({ attributes }) => new URL(decoded(attributes.src), `${SITE_ORIGIN}/`).href);
  const links = find(tree, ({ tag }) => tag === 'a').map(({ attributes }) => decoded(attributes.href || ''));
  return { html, main, images: [...new Set(images)], links, early };
};

// Where a reader of feeds finds the posts. The API writes it.
const feed =
  `<link rel="alternate" type="application/rss+xml" title="${escapeHtml(FEED_TITLE)}" ` +
  `href="${escapeHtml(VITE_API_URL.replace(/\/+$/, '') + FEED)}" data-page-only />`;

// Nobody has to find a page with nothing on it.
const EMPTY = { blog: !posts.length, codingLab: !things.length };

const fixed = publicRoutes
  .filter(({ path }) => !path.includes(':'))
  .map(({ id, path, title, description, sitemap: indexed }) => ({
    ...read(path, EMPTY[id] ? { least: 40 } : {}), path, title, description, image: sectionImage(id), noindex: !indexed, graphOf: GRAPHS[id],
    ...(id === 'blog' && { later: [feed] }), unlisted: Boolean(EMPTY[id]),
  }));

// The owner may have little to say about a small thing.
const LITTLE = 20;
const labPage = (thing, image) => {
  const path = labPath(thing);
  return {
    ...read(path, { least: LITTLE }), path, image, title: headTitle(labTitle(thing)), typed: true, description: labDescription(thing),
    noindex: !labIsFound(thing), graphOf: (own) => labGraph(thing, own),
  };
};
// A part of the site is only to be shared: a visitor is led on to the home page, so search leaves it out.
const partImage = ({ builtin, name }) => shared(shares.at(`lab-${builtin}`), `${name}, made of dots`);
const partPages = labParts(catalogue.lab).map((thing) => labPage(thing, partImage(thing)));
const ownThings = things.filter(({ builtin }) => !builtin);
const ownPages = ownThings.map((thing) => {
  const drawn = shares.of('lab', thing);
  return labPage(thing, drawn ? shared(drawn, thing.name) : sectionImage('codingLab'));
});
const labPages = [...partPages, ...ownPages];
const linked = new Set(fixed.find(({ path }) => path === '/coding-lab').links);
for (const { path } of ownPages) {
  if (!linked.has(path)) problems.push(`/coding-lab has no link to ${path}`);
}

const projectPages = Object.values(catalogue.details).map((project) => {
  const path = projectPath(project);
  const page = read(path, { least: LITTLE });
  const words = wordsOf(project.value);
  const description = words.description || projectDescription(project);
  const drawn = shares.of('project', project);
  const image = drawn ? shared(drawn, projectTitle(project)) : sectionImage('projects');
  if (!letters(decoded(textOf(page.main))).includes(letters(project.title))) {
    problems.push(`${path} does not show the name of the project`);
  }
  return {
    ...page, path, description, image, typed: true,
    title: headTitle(words.title || projectTitle(project)),
    graphOf: (own) => projectGraph(project, own),
  };
});

const listed = new Set(fixed.find(({ path }) => path === '/projects').links);
for (const { path } of projectPages) {
  if (!listed.has(path)) problems.push(`/projects has no link to ${path}`);
}

const postPages = posts.map((post, i) => {
  const row = catalogue.posts[i];
  const path = postPath(post);
  const page = read(path, { post, least: LITTLE });
  const drawn = shares.of('post', row);
  const image = drawn ? shared(drawn, post.coverAlt || post.title) : sectionImage('blog');
  const says = letters(decoded(textOf(page.main).replace(/&#(?:10|32);/g, ' ')));
  if (!articleOf(post.body).blocks.every((block) => says.includes(letters(wordsIn(block))))) {
    problems.push(`${path} does not show the whole text of the post`);
  }
  return {
    ...page, path, image, typed: true,
    description: postDescription(post),
    title: headTitle(post.seoTitle || post.title),
    article: articleTags(post),
    // The app opens with it instead of asking for it. See components/blog/usePost.js.
    later: [feed, `<script id="post-data" type="application/json" data-page-only>${scriptJson(post)}</script>`],
    graphOf: () => postGraph(row, { image }),
  };
});
const posted = new Set(fixed.find(({ path }) => path === '/blog').links);
for (const { path } of postPages) {
  if (!posted.has(path)) problems.push(`/blog has no link to ${path}`);
}

const pages = [...fixed, ...labPages, ...projectPages, ...postPages];

// When a page last changed: today, unless the last release said the same. The
// menu and the footer do not count.
const CHANGES = 'pages/changes.json';
const lastRelease = (name) => {
  const file = resolve(projectDirectory, '../deploy/web', name);
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
};
const before = JSON.parse(lastRelease(CHANGES) || '{}');
const changes = {};
for (const page of pages) {
  const says = [page.title, page.description, page.image.url, toText(page.main)];
  const hash = createHash('sha256').update(JSON.stringify(says)).digest('hex').slice(0, 16);
  page.changed = before[page.path]?.hash === hash ? before[page.path].changed : today;
  page.graph = page.graphOf?.(page);
  if (!page.noindex) changes[page.path] = { hash, changed: page.changed };
}

function toText(node) {
  if (typeof node === 'string') return node;
  return [node.attributes.href, node.attributes.src, ...node.children.map(toText)].filter(Boolean).join(' ');
}

const template = readFileSync(resolve(distDirectory, 'index.html'), 'utf8');
rmSync(resolve(distDirectory, 'pages'), { recursive: true, force: true });
const write = (name, content) => {
  const file = resolve(distDirectory, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};

// Worth a look, but the words are those of the owner: see `typed`.
const advice = [];
const checked = ({ path, noindex, typed }, html) => {
  const url = path && SITE_ORIGIN + path;
  (typed ? advice : problems).push(...adviceOf(html).map((words) => `${path ?? NOT_FOUND}: ${words}`));
  problems.push(...problemsOf({ url, html, noindex: Boolean(noindex) }).map((problem) => `${path ?? NOT_FOUND}: ${problem}`));
  return html;
};
const texts = pages.map((page) => ({ path: page.path, typed: page.typed, html: checked(page, written(template, page)) }));
const WORDS = ['title', 'description'];
problems.push(...problemsAcross(texts, ['picture']), ...problemsAcross(texts.filter(({ typed }) => !typed), WORDS));
advice.push(...problemsAcross(texts, WORDS).filter((words) => !problems.includes(words)));
// Apache decodes the address before it looks for the file.
texts.forEach(({ path, html }) => write(`pages/${path === '/' ? 'home' : decodeURI(path).slice(1)}.html`, html));

const notFound = {
  ...read(NOT_FOUND), path: null, title: withSiteName('Page not found'), image: sectionImage('home'), noindex: true,
  description: 'There is no page at this address. It may have a typo, or something moved.',
};
write('pages/404.html', checked(notFound, written(template, notFound, NOT_FOUND)));
for (const { url } of new Set(pages.map(({ image }) => image))) {
  problems.push(...problemsOfPicture(readFileSync(resolve(distDirectory, `.${new URL(url).pathname}`))).map((problem) => `${url}: ${problem}`));
}
// The shell with a noindex of its own. robots.txt does not name the panel.
write(
  'pages/admin.html',
  written(template, { path: null, title: withSiteName('Admin'), description: 'For the owner of this site.', image: sectionImage('home'), noindex: true }, null)
);
const own = ({ path }, name, kind, row) => [path, { print: facts.printOf(kind, row), share: name }];
write(
  'pages/built.json',
  `${JSON.stringify({
    api: VITE_API_URL.replace(/\/+$/, ''),
    look: LOOK,
    cards: { blog: sectionImage('blog'), projects: sectionImage('projects'), codingLab: sectionImage('codingLab') },
    things: Object.fromEntries(labParts(catalogue.lab).map((thing) => [thing.builtin, partImage(thing)])),
    words: PROJECT_WORDS,
    pages: Object.fromEntries([
      ...projectPages.map((page, i) => own(page, shares.of('project', Object.values(catalogue.details)[i]), 'project', Object.values(catalogue.details)[i])),
      ...postPages.map((page, i) => own(page, shares.of('post', catalogue.posts[i]), 'post', catalogue.posts[i])),
      ...(catalogue.lab || []).filter((row) => labPages.some(({ path }) => path === labPath(row)))
        .map((row) => own({ path: labPath(row) }, row.builtin ? shares.at(`lab-${row.builtin}`) : shares.of('lab', row), 'lab', row)),
    ]),
  })}\n`
);
write(
  'llms.txt',
  [
    `# ${NAME}`, '', `> ${publicRoutes.find(({ id }) => id === 'home').description}`, '',
    ...[['Pages', fixed], ['Projects', projectPages], ['Coding Lab', ownPages], ['Blog', postPages]].filter(([, list]) => list.length).flatMap(([name, list]) => [
      `## ${name}`, '', ...list.filter(({ noindex, unlisted }) => !noindex && !unlisted).map(({ path, title, description }) => `- [${title.endsWith(` | ${NAME}`) ? title.slice(0, -NAME.length - 3) : title}](${SITE_ORIGIN}${path}): ${description}`), '',
    ]),
  ].join('\n')
);
write(CHANGES, `${JSON.stringify(changes, null, 1)}\n`);
write(
  'sitemap.xml',
  sitemap(
    pages
      .filter(({ noindex, unlisted }) => !noindex && !unlisted)
      .map(({ path, changed, images }) => ({ url: SITE_ORIGIN + path, changed, images }))
  )
);
write(
  '.htaccess',
  swap(
    readFileSync(resolve(projectDirectory, '../scripts/htaccess/web.htaccess'), 'utf8'),
    / *# addresses-of-the-build\n/,
    `${rewriteRules({
      routes: [...fixed, ...partPages, ...ownPages].map(({ path }) => path).filter((path) => path !== '/'),
      projects: catalogue.projects,
      posts: true,
      moved: [...catalogue.posts.map((row) => [row, postPath]), ...ownThings.map((row) => [row, labPath])]
        .flatMap(([row, pathOf]) => (row.previousSlugs || []).map((slug) => ({ from: pathOf({ slug }), to: pathOf(row) }))),
      origin: SITE_ORIGIN,
      before: lastRelease('.htaccess'),
    })}\n`
  )
);

if (advice.length) console.warn(['Could be said better:', ...advice].join('\n  '));
if (problems.length) {
  if (process.env.REQUIRE_CATALOGUE) throw new Error(`Static pages are not complete:\n  ${problems.join('\n  ')}`);
  warn('Static pages are not complete', ...problems);
}
console.log(`Static pages: ${fixed.length} route(s), ${labPages.length} lab thing(s), ${projectPages.length} project(s), ${postPages.length} post(s) and the 404 page.`);
// The renderer keeps the process alive.
process.exit(0);
