'use strict';

const {
  articleTags, escapeHtml, headTitle, labDescription, labGraph, labIsFound, labPath, labTitle, postDescription, postGraph, postPath,
  projectDescription, projectGraph, projectPath, projectTitle, webUrl, written, SITE,
} = require('./tags');
const feedBody = require('../feedBody');

// A post, a project or a thing of the lab as one plain page, for the time until
// the next build of the site draws it from the app itself.

const KEPT = new Set([
  'p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'strong', 'b', 'em', 'i', 's', 'u', 'br', 'hr',
  'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);
const TOKEN = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>|<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)|</g;

const attribute = (text, name) => new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i').exec(text)?.[1];
const plain = (value) => String(value ?? '').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&');

/** Only known tags, without their attributes. Links and pictures keep a checked address. */
const plainHtml = (html, api) => {
  const text = String(html ?? '');
  if (!/<[a-z][^>]*>/i.test(text)) {
    return text.split(/\n\s*\n/).filter((part) => part.trim()).map((part) => `<p>${escapeHtml(part.trim())}</p>`).join('\n');
  }
  return text.replace(TOKEN, (all, dropped, closing, name, rest, words) => {
    if (words !== undefined) return words.replace(/>/g, '&gt;');
    if (all === '<') return '&lt;';
    const tag = name?.toLowerCase();
    if (!tag) return '';
    if (tag === 'a') {
      if (closing) return '</a>';
      const href = plain(attribute(rest, 'href'));
      const url = /^\/(?!\/)/.test(href) ? href : webUrl(href);
      return url ? `<a href="${escapeHtml(url)}">` : '<a>';
    }
    if (tag === 'img') {
      const src = plain(attribute(rest, 'src'));
      const url = /^\/?uploads\//.test(src) ? `${api}/${src.replace(/^\//, '')}` : webUrl(src);
      return url ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(plain(attribute(rest, 'alt')))}" loading="lazy" />` : '';
    }
    return KEPT.has(tag) ? `<${closing}${tag}>` : '';
  });
};

/** Headings that follow the h1 without a gap: those before the first h2 move up. An overview starts with h3. */
const stepped = (html) => {
  const first = html.indexOf('<h2>');
  const end = first < 0 ? html.length : first;
  return html.slice(0, end).replace(/<(\/?)h([34])>/g, (all, closing, level) => `<${closing}h${level - 1}>`) + html.slice(end);
};

const NAV = [['/', 'Home'], ['/projects', 'Projects'], ['/about-me', 'About'], ['/blog', 'Blog'], ['/contact', 'Contact']];
const nav = `<nav>\n<ul>\n${NAV.map(([path, name]) => `<li><a href="${path}">${name}</a></li>`).join('\n')}\n</ul>\n</nav>`;

const img = (api, path, alt, size) =>
  path
    ? `<img src="${escapeHtml(`${api}/${encodeURI(path)}`)}" alt="${escapeHtml(alt)}"${size?.width && size?.height ? ` width="${size.width}" height="${size.height}"` : ''} loading="lazy" />`
    : '';

const page = (...parts) => [nav, '<main>', ...parts.filter(Boolean), '</main>'].join('\n');

const postPage = (post, { api }) => ({
  path: postPath(post),
  title: headTitle(post.seoTitle || post.title),
  description: postDescription(post),
  article: articleTags(post),
  graphOf: (image) => postGraph(post, { image }),
  html: page(
    `<h1>${escapeHtml(post.title)}</h1>`,
    post.summary && `<p>${escapeHtml(post.summary)}</p>`,
    `<p>By <a href="/about-me">Khalid Ahammed</a>, <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(String(post.publishedAt).slice(0, 10))}</time></p>`,
    img(api, post.cover, post.coverAlt || post.title, post.coverSize),
    stepped(plainHtml(feedBody(post.body ?? ''), api)),
    '<p><a href="/blog">See all posts</a></p>'
  ),
  images: post.cover ? [`${api}/${encodeURI(post.cover)}`] : [],
});

const linkList = (links) =>
  links.length > 0 &&
  `<ul>\n${links.map(([url, label]) => `<li><a href="${escapeHtml(webUrl(url))}">${escapeHtml(label)}</a></li>`).join('\n')}\n</ul>`;
const named = ({ url, label }) => [url, label || webUrl(url)];
const isWeb = ([url]) => webUrl(url);

const fact = (label, value) => (value ? `<dt>${label}</dt>\n<dd>${escapeHtml(value)}</dd>` : '');

const projectPage = (project, { api, words = {}, changed }) => {
  const path = projectPath(project);
  const own = words[String(project.value).toLowerCase()] || {};
  const description = own.description || projectDescription(project);
  const pictures = [project.thumbnailContents?.[0], ...(project.sliderContents || [])].filter((item) => item?.url);
  const links = [
    [project.siteLink, 'Open the website'], [project.codeLink, 'See the code'], [project.designLink, 'See the design'],
    ...(project.links || []).map(named),
  ].filter(isWeb);
  const facts = fact('My role', (project.role || []).join(', ')) + fact(/\p{L}/u.test(project.locationYear || project.date || '') ? 'Where and when' : 'When', project.locationYear || project.date) + fact('Built with', (project.techStack || []).join(', '));
  return {
    path,
    title: headTitle(own.title || projectTitle(project)),
    description,
    graphOf: (image) => projectGraph(project, { path, description, image, changed }),
    html: page(
      `<h1>${escapeHtml(project.title)}</h1>`,
      project.subtitle && `<p>${escapeHtml(project.subtitle)}</p>`,
      facts && `<dl>\n${facts}\n</dl>`,
      linkList(links),
      stepped(plainHtml(project.overview, api)),
      ...pictures.map((item, i) => img(api, item.url, i ? `${project.title}, picture ${i}` : projectTitle(project), item)),
      '<p><a href="/projects">See all projects</a></p>'
    ),
    images: pictures.map((item) => `${api}/${encodeURI(item.url)}`),
  };
};

const labPage = (thing, { api, changed }) => {
  const own = !thing.builtin;
  const description = labDescription(thing);
  return {
    path: labPath(thing),
    title: headTitle(labTitle(thing)),
    description,
    noindex: !labIsFound(thing),
    graphOf: (image) => labGraph(thing, { image, changed }),
    html: page(
      `<h1>${escapeHtml(thing.name)}</h1>`,
      `<p>${escapeHtml(own ? thing.line : description)}</p>`,
      own ? linkList((thing.links || []).map(named).filter(isWeb)) : `<p><a href="/#${escapeHtml(thing.builtin)}">Open it</a></p>`,
      own && img(api, thing.picture, thing.name, thing.pictureSize),
      own && stepped(plainHtml(feedBody(thing.body ?? ''), api)),
      own && '<p><a href="/coding-lab">See the whole Coding Lab</a></p>'
    ),
    images: own && thing.picture ? [`${api}/${encodeURI(thing.picture)}`] : [],
  };
};

const PAGES = { post: postPage, project: projectPage, lab: labPage };

const wholePage = (template, { graphOf, ...rest }, image) => written(template, { ...rest, image, graph: graphOf(image) });

/** What an old address answers: the same preview, and the way to the new one. */
const movedPage = (template, own, image, from) => {
  const to = SITE + own.path;
  return written(
    template,
    {
      ...own,
      image,
      graph: null,
      html: `<p><a href="${escapeHtml(own.path)}">${escapeHtml(own.title)}</a></p>`,
      early: [`<meta http-equiv="refresh" content="0; url=${escapeHtml(to)}" />`],
    },
    from
  );
};

module.exports = { PAGES, wholePage, movedPage, plainHtml };
