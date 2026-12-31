#!/usr/bin/env node

// The last step of `npm run build`. Writes dist/pages/<route>.html for every
// public address: the built index.html with the page's own tags, structured
// data, words, links and pictures, for readers that do not run JavaScript. Link
// previews and most crawlers besides Google's are such readers.
//
// The words come from the React pages themselves, rendered here once, so they
// cannot differ from what a visitor sees. Also writes the sitemap and the
// .htaccess that serves these files. The Upwork copy is never indexed and gets
// none of it.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import react from '@vitejs/plugin-react';
import { loadEnv, runnerImport } from 'vite';

import { asPost } from '../src/api/postShape.js';
import { articleOf, wordsIn } from '../src/components/blog/body.js';
import {
  articleTags, blogOf, BLOG_STEP, breadcrumbOf, FEED, FEED_TITLE, graphJson, postingOf, scriptJson,
} from '../src/components/blog/structured.js';
import {
  postPath, projectPath, projectTitle, publicRoutes, summarise, withSiteName,
} from '../src/Constants/routes.js';
import { wordsOf } from '../src/Constants/search.js';
import { rewriteRules } from './addresses.mjs';
import { distDirectory, projectDirectory, readCatalogue, SITE_ORIGIN, warn } from './catalogue.mjs';
import { cataloguePlugin } from './cataloguePlugin.mjs';
import { sitemap } from './generate-sitemap.mjs';
import { find, parse, textOf, toStaticHtml } from './staticHtml.mjs';

const { VITE_API_URL = '', VITE_IS_UPWORK } = loadEnv('production', projectDirectory, 'VITE_');
if (VITE_IS_UPWORK === 'true') {
  // Its robots.txt would lead to the personal site.
  const robots = resolve(distDirectory, 'robots.txt');
  writeFileSync(robots, `${readFileSync(robots, 'utf8').replace(/^Sitemap:.*\n?/gm, '').trim()}\n`);
  console.log('No static pages: the Upwork copy is not indexed.');
  process.exit(0);
}

const NAME = 'Khalid Ahammed';
const PERSON_ID = `${SITE_ORIGIN}/#person`;
const SHARE = { url: `${SITE_ORIGIN}/og-banner.jpg`, width: 1200, height: 630, alt: 'Khalid Ahammed, software engineer' };
const NOT_FOUND = '/404';
const today = new Date().toISOString().slice(0, 10);

const problems = [];

const HIDE_FROM_APP = `<style>
html[data-js] #page-text{display:none}
html:not([data-js]) #boot{display:none}
html:not([data-js]) body{background-color:#0b0b0c}
#page-text{box-sizing:border-box;max-width:46em;margin:0 auto;padding:3em 1.5em;color:#d5d5d5;font-family:PP Neue Montreal,sans-serif;line-height:1.6}
#page-text a{color:inherit;text-decoration:underline}
#page-text img{max-width:100%;height:auto}
#page-text h1{font-size:2em}
#page-text dd{margin:0 0 .75em}
</style>`;

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const decoded = (value) =>
  value.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const letters = (text) => text.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

const withinTags = (text) => String(text ?? '').replace(/<[^>]*>/g, ' ');

const webUrl = (value) => {
  try {
    const url = new URL(String(value || '').trim());
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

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
const author = { '@type': 'Person', '@id': PERSON_ID, name: NAME, url: `${SITE_ORIGIN}/` };
const website = {
  '@type': 'WebSite',
  '@id': `${SITE_ORIGIN}/#website`,
  name: NAME,
  alternateName: 'khalidahammed.com',
  url: `${SITE_ORIGIN}/`,
  inLanguage: 'en',
  author: { '@id': PERSON_ID },
};

const breadcrumb = (...steps) => breadcrumbOf(steps, SITE_ORIGIN);

// The page is his write-up, so it is an article. What it is about says no more
// than the catalogue does: an application would need prices and ratings.
const projectData = (project, { path, description, image, changed }) => {
  const code = webUrl(project.codeLink);
  const site = webUrl(project.siteLink);
  return {
    '@type': 'Article',
    '@id': `${SITE_ORIGIN}${path}#article`,
    headline: projectTitle(project),
    description,
    image: image.url,
    inLanguage: 'en',
    author,
    ...(project.createdAt ? { datePublished: project.createdAt } : {}),
    dateModified: changed,
    mainEntityOfPage: SITE_ORIGIN + path,
    isPartOf: { '@id': website['@id'] },
    ...(project.techStack?.length ? { keywords: project.techStack.join(', ') } : {}),
    about: {
      '@type': code ? 'SoftwareSourceCode' : 'CreativeWork',
      name: project.title,
      ...(site || code ? { url: site || code } : {}),
      ...(code ? { codeRepository: code } : {}),
    },
  };
};

const GRAPHS = {
  home: ({ changed }) => [
    { '@type': 'ProfilePage', url: `${SITE_ORIGIN}/`, dateModified: changed, mainEntity: { '@id': PERSON_ID } },
    person,
    website,
  ],
  projects: () => [
    {
      '@type': 'CollectionPage',
      url: `${SITE_ORIGIN}/projects`,
      name: 'Projects',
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
  blog: ({ description }) => [blogOf(posts, { site: SITE_ORIGIN, description }), breadcrumb(BLOG_STEP)],
};

// The files

const headTags = ({ path, title, description, image, graph, noindex, early = [], article, later = [] }) => {
  const url = SITE_ORIGIN + path;
  const meta = (kind, name, content) => content && `<meta ${kind}="${name}" content="${escapeHtml(content)}" />`;
  const json = graph && graphJson(graph);

  return [
    ...early,
    `<title>${escapeHtml(title)}</title>`,
    meta('name', 'description', description),
    path !== NOT_FOUND && `<link rel="canonical" href="${escapeHtml(url)}" />`,
    noindex
      ? '<meta name="robots" content="noindex" data-page-only />'
      : '<meta name="robots" content="max-image-preview:large" />',
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    path !== NOT_FOUND && meta('property', 'og:url', url),
    meta('property', 'og:image', image.url),
    image.width && meta('property', 'og:image:width', image.width).replace(' />', ' data-page-only />'),
    image.height && meta('property', 'og:image:height', image.height).replace(' />', ' data-page-only />'),
    meta('property', 'og:image:alt', image.alt),
    meta('property', 'og:type', article ? 'article' : 'website'),
    ...(article || []).map((tag) => meta(...tag).replace(' />', ' data-page-only />')),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image.url),
    json && `<script type="application/ld+json" data-page-only>${json}</script>`,
    ...later,
    HIDE_FROM_APP,
  ]
    .filter(Boolean)
    .join('\n    ');
};

const swap = (html, pattern, replacement) => {
  if (!pattern.test(html)) throw new Error(`index.html has no ${pattern}, see bootShell in vite.config.js`);
  // A function: a `$` in the text would be read as a substitution pattern.
  return html.replace(pattern, () => replacement);
};

const written = (template, page) => {
  let html = swap(template, /<!--page-meta-->[\s\S]*?<!--\/page-meta-->/, headTags(page));
  html = swap(html, /<html /, `<html data-page="${escapeHtml(page.path)}" `);
  return swap(html, /<!--page-text-->/, `<div id="page-text">\n${page.html}\n</div>`);
};

// Reading the pages

const catalogue = readCatalogue();
problems.push(...catalogue.problems);

const posts = catalogue.posts.map(asPost);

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
const read = (path, post) => {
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
  if (textOf(main).trim().length < 80) throw new Error(`${path} says nothing without a browser`);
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

const fixed = publicRoutes
  .filter(({ path }) => !path.includes(':'))
  .map(({ id, path, title, description, sitemap: indexed }) => ({
    ...read(path), path, title, description, image: SHARE, noindex: !indexed, graphOf: GRAPHS[id],
    ...(id === 'blog' ? { later: [feed], unlisted: !posts.length } : {}),
  }));

const projectPages = Object.values(catalogue.details).map((project) => {
  const path = projectPath(project);
  const page = read(path);
  const words = wordsOf(project.value);
  const description = words.description || summarise(withinTags(project.overview));
  const [first] = page.images;
  const size = (project.thumbnailContents || []).find(({ url }) => first?.endsWith(encodeURI(url))) || {};
  const image = first
    ? { url: first, width: size.width, height: size.height, alt: projectTitle(project) }
    : SHARE;
  if (!letters(decoded(textOf(page.main))).includes(letters(project.title))) {
    problems.push(`${path} does not show the name of the project`);
  }
  return {
    ...page, path, description, image,
    title: withSiteName(words.title || projectTitle(project)),
    graphOf: (own) => [
      projectData(project, own),
      website,
      breadcrumb({ name: 'Projects', path: '/projects' }, { name: project.title, path }),
    ],
  };
});

const listed = new Set(fixed.find(({ path }) => path === '/projects').links);
for (const { path } of projectPages) {
  if (!listed.has(path)) problems.push(`/projects has no link to ${path}`);
}

const postPages = posts.map((post) => {
  const path = postPath(post);
  const page = read(path, post);
  const image = post.cover
    ? { url: new URL(encodeURI(post.cover), `${VITE_API_URL}/`).href, ...post.coverSize, alt: post.coverAlt || post.title }
    : SHARE;
  const says = letters(decoded(textOf(page.main).replace(/&#(?:10|32);/g, ' ')));
  if (!articleOf(post.body).blocks.every((block) => says.includes(letters(wordsIn(block))))) {
    problems.push(`${path} does not show the whole text of the post`);
  }
  return {
    ...page, path, image,
    description: summarise(post.seoDescription || post.summary || withinTags(post.body)),
    title: withSiteName(post.seoTitle || post.title),
    article: articleTags(post),
    // The app opens with it instead of asking for it. See components/blog/usePost.js.
    later: [feed, `<script id="post-data" type="application/json" data-page-only>${scriptJson(post)}</script>`],
    graphOf: () => [
      postingOf(post, { site: SITE_ORIGIN, image: image.url }),
      website,
      breadcrumb(BLOG_STEP, { name: post.title, path }),
    ],
  };
});
const posted = new Set(fixed.find(({ path }) => path === '/blog').links);
for (const { path } of postPages) {
  if (!posted.has(path)) problems.push(`/blog has no link to ${path}`);
}

const pages = [...fixed, ...projectPages, ...postPages];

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

for (const page of pages) {
  // Apache decodes the address before it looks for the file.
  write(`pages/${page.path === '/' ? 'home' : decodeURI(page.path).slice(1)}.html`, written(template, page));
}
write(
  'pages/404.html',
  written(template, {
    ...read(NOT_FOUND), path: NOT_FOUND, title: withSiteName('Page not found'), image: SHARE, noindex: true,
  })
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
      routes: fixed.map(({ path }) => path).filter((path) => path !== '/'),
      projects: catalogue.projects,
      posts: true,
      origin: SITE_ORIGIN,
      before: lastRelease('.htaccess'),
    })}\n`
  )
);

if (problems.length) {
  if (process.env.REQUIRE_CATALOGUE) throw new Error(`Static pages are not complete:\n  ${problems.join('\n  ')}`);
  warn('Static pages are not complete', ...problems);
}
console.log(`Static pages: ${fixed.length} route(s), ${projectPages.length} project(s), ${postPages.length} post(s) and the 404 page.`);
// The renderer keeps the process alive.
process.exit(0);
