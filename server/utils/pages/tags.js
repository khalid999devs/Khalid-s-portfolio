'use strict';

// What search engines and chats read in the head of a page. The build writes
// every page with it and the API those that changed since. No packages, see
// facts.js. client/tests/share.test.mjs compares it with what the app itself uses.

const SITE = 'https://khalidahammed.com';
const NAME = 'Khalid Ahammed';
const PERSON_ID = `${SITE}/#person`;

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// The same words as client/src/utils/present.js finds, or a result would show "&amp;".
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™', times: '×', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…' };
const decoded = (text) =>
  text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi, (whole, ten, hex, name) => {
    if (name) return Object.hasOwn(ENTITIES, name) ? ENTITIES[name] : whole;
    const code = ten ? Number(ten) : parseInt(hex, 16);
    return code && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
const SILENT = /<(script|style|iframe|object|template)\b[\s\S]*?(?:<\/\1\s*>|$)|<!--[\s\S]*?-->/gi;
const withoutTags = (html) => decoded(String(html ?? '').replace(SILENT, ' ').replace(/<\/?[a-z][a-z0-9]*\b[^>]*>/gi, ' '));

const summarise = (text, limit = 155) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  return `${clean.slice(0, limit).replace(/[\s,.]+\S*$|[\uD800-\uDBFF]$/, '')}…`;
};

const withSiteName = (title) => (title ? `${title} | ${NAME}` : NAME);
// A result shows about 70 letters of a title and 155 of a description. The owner
// writes what they like, so the rest is made to fit here.
const MOST_TITLE = 70;
const LEAST_DESCRIPTION = 60;
/** The title of a page: with the name of the site when there is room for it. */
const headTitle = (title) => {
  const whole = withSiteName(title);
  return whole.length <= MOST_TITLE ? whole : summarise(title, MOST_TITLE - 1);
};
const described = (text, more) => {
  const said = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (said.length >= LEAST_DESCRIPTION) return summarise(said);
  return [said && `${said}${/[.!?…]$/.test(said) ? '' : '.'}`, more].filter(Boolean).join(' ');
};
const projectPath = ({ value, id }) => `/singleProject/${encodeURI(value)}@${id}`;
const postPath = ({ slug }) => `/blog/${encodeURIComponent(slug)}`;
const labPath = ({ slug }) => `/coding-lab/${encodeURIComponent(slug)}`;
// The same as in client/src/Constants/lab.js. A result cuts a title at 70 with the name of the site.
const labTitle = ({ name }) => (name.length <= 41 ? `${name}, Coding Lab` : summarise(name, 52));
const labDescription = ({ description, line, body }) =>
  described(description || [line, withoutTags(body)].filter(Boolean).join(' '), `A small thing to play with from the Coding Lab of ${NAME}.`);
/** A part of the home page is only led to, and a page that says next to nothing is no answer to a search. */
const labIsFound = ({ builtin, body }) => !builtin && withoutTags(body).trim() !== '';
const projectTitle = ({ title, subtitle }) => [title, subtitle].filter(Boolean).join(', ');
const projectDescription = (project) =>
  described(withoutTags(project.overview).trim() || projectTitle(project), `A project by ${NAME}: what it does and how it was built.`);
const postDescription = ({ seoDescription, summary, body }) =>
  described(seoDescription || summary || withoutTags(body), `A post from the blog of ${NAME} about mobile, web, system design and AI.`);

const webUrl = (value) => {
  try {
    const url = new URL(String(value || '').trim());
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

// Structured data

const author = { '@type': 'Person', '@id': PERSON_ID, name: NAME, url: `${SITE}/` };
const website = {
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  name: NAME,
  alternateName: 'khalidahammed.com',
  url: `${SITE}/`,
  inLanguage: 'en',
  author: { '@id': PERSON_ID },
};

/** `steps`: { name, path } after the home page. */
const breadcrumb = (...steps) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Home', path: '/' }, ...steps].map(({ name, path }, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: SITE + path,
  })),
});

const picture = ({ url, width, height }) => ({ '@type': 'ImageObject', url, ...(width && height ? { width, height } : {}) });

// The page is his write-up, so it is an article. What it is about says no more
// than the catalogue does: an application would need prices and ratings.
const projectGraph = (project, { path, description, image, changed }) => {
  const code = webUrl(project.codeLink);
  const site = webUrl(project.siteLink);
  return [
    {
      '@type': 'Article',
      '@id': `${SITE}${path}#article`,
      headline: projectTitle(project),
      description,
      image: picture(image),
      inLanguage: 'en',
      author,
      ...(project.createdAt ? { datePublished: project.createdAt } : {}),
      ...(changed ? { dateModified: changed } : {}),
      mainEntityOfPage: SITE + path,
      isPartOf: { '@id': website['@id'] },
      ...(project.techStack?.length ? { keywords: project.techStack.join(', ') } : {}),
      about: {
        '@type': code ? 'SoftwareSourceCode' : 'CreativeWork',
        name: project.title,
        ...(site || code ? { url: site || code } : {}),
        ...(code ? { codeRepository: code } : {}),
      },
    },
    website,
    breadcrumb({ name: 'Projects', path: '/projects' }, { name: project.title, path }),
  ];
};

const labGraph = (thing, { image, changed = thing.updatedAt } = {}) => {
  const path = labPath(thing);
  const steps = breadcrumb({ name: 'Coding Lab', path: '/coding-lab' }, { name: thing.name, path });
  if (thing.builtin) return [steps];
  return [
    {
      '@type': 'Article',
      '@id': `${SITE}${path}#article`,
      headline: thing.name,
      description: labDescription(thing),
      image: picture(image),
      inLanguage: 'en',
      author,
      ...(thing.createdAt ? { datePublished: thing.createdAt } : {}),
      ...(changed ? { dateModified: changed } : {}),
      mainEntityOfPage: SITE + path,
      isPartOf: { '@id': website['@id'] },
    },
    website,
    steps,
  ];
};

const words = (body) => withoutTags(body).split(/\s+/).filter(Boolean).length;

const postGraph = (post, { image }) => {
  const path = postPath(post);
  const url = SITE + path;
  const minutes = Math.max(1, Math.round(post.readingMinutes) || 1);
  return [
    {
      '@type': 'BlogPosting',
      '@id': `${url}#post`,
      headline: post.title,
      description: postDescription(post),
      image: picture(image),
      datePublished: post.publishedAt,
      dateModified: post.updatedAt || post.publishedAt,
      author,
      publisher: author,
      mainEntityOfPage: url,
      url,
      inLanguage: 'en',
      isPartOf: { '@type': 'Blog', '@id': `${SITE}/blog#blog`, name: `Blog of ${NAME}`, url: `${SITE}/blog` },
      ...(post.body ? { wordCount: words(post.body) } : {}),
      timeRequired: `PT${minutes}M`,
      ...(post.tags?.length ? { keywords: post.tags.join(', ') } : {}),
    },
    website,
    breadcrumb({ name: 'Blog', path: '/blog' }, { name: post.title, path }),
  ];
};

/** The tags of a post that no other page has, as [attribute, name, content]. */
const articleTags = (post) =>
  [
    ['property', 'article:published_time', post.publishedAt],
    ['property', 'article:modified_time', post.updatedAt],
    ['property', 'article:author', `${SITE}/`],
    ...(post.tags || []).map((tag) => ['property', 'article:tag', tag]),
  ].filter(([, , content]) => content);

/** JSON inside a <script> must not be able to end it. */
const scriptJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

// The head

// The words of the page, for readers without JavaScript. The app takes their place.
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

const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

/**
 * `path` null: the page has no address of its own. `image`: { url, width, height,
 * alt }. `data-page-only` leaves with the page when the visitor moves on, see
 * components/utils/MetaCard.jsx.
 */
const headTags = ({ path, title, description, image, graph, noindex, early = [], article, later = [] }) => {
  const url = path && SITE + path;
  const meta = (kind, name, content) => content && `<meta ${kind}="${name}" content="${escapeHtml(content)}" />`;
  const own = (...tag) => meta(...tag)?.replace(/ \/>$/, ' data-page-only />');

  return [
    ...early,
    `<title>${escapeHtml(title)}</title>`,
    meta('name', 'description', description),
    url && `<link rel="canonical" href="${escapeHtml(url)}" />`,
    noindex ? own('name', 'robots', 'noindex') : meta('name', 'robots', 'max-image-preview:large'),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image.url),
    own('property', 'og:image:type', TYPES[/\.(\w+)$/.exec(image.url)?.[1]]),
    own('property', 'og:image:width', image.width),
    own('property', 'og:image:height', image.height),
    meta('property', 'og:image:alt', image.alt),
    meta('property', 'og:type', article ? 'article' : 'website'),
    ...(article || []).map((tag) => own(...tag)),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image.url),
    own('name', 'twitter:image:alt', image.alt),
    graph && `<script type="application/ld+json" data-page-only>${scriptJson({ '@context': 'https://schema.org', '@graph': graph })}</script>`,
    ...later,
    HIDE_FROM_APP,
  ]
    .filter(Boolean)
    .join('\n    ');
};

const swap = (html, pattern, replacement) => {
  if (!pattern.test(html)) throw new Error(`index.html has no ${pattern}, see bootShell in client/vite.config.js`);
  // A function: a `$` in the text would be read as a substitution pattern.
  return html.replace(pattern, () => replacement);
};

/** The index.html of the build with the tags and words of one page. `at` is the address it stands for. */
const written = (template, page, at = page.path) => {
  let html = swap(template, /<!--page-meta-->[\s\S]*?<!--\/page-meta-->/, headTags(page));
  if (at) html = swap(html, /<html /, `<html data-page="${escapeHtml(at)}" `);
  return swap(html, /<!--page-text-->/, page.html ? `<div id="page-text">\n${page.html}\n</div>` : '');
};

module.exports = {
  SITE, NAME, PERSON_ID, author, website,
  articleTags, breadcrumb, escapeHtml, headTitle, labDescription, labGraph, labIsFound, labPath, labTitle, postDescription, postGraph, postPath, projectDescription, projectGraph, projectPath, projectTitle,
  scriptJson, summarise, swap, webUrl, withoutTags, withSiteName, written,
};
