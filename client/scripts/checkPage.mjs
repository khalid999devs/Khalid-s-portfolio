// What a chat or a search engine would miss on a page, in words. The build runs
// it on every page it writes, the tests of the server on the pages the API writes
// and verification/bots.mjs on a host. No packages.

export const SITE = 'https://khalidahammed.com';
export const MOST_BYTES = 300 * 1024;

const TITLE = [15, 70];
const DESCRIPTION = [60, 160];
// Search engines take these for claims somebody has to prove.
const INVENTED = ['aggregateRating', 'review', 'offers', 'ratingValue', 'reviewCount'];

const decoded = (value) =>
  value
    .replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const attributesOf = (tag) =>
  Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map(([, name, value]) => [name.toLowerCase(), decoded(value)]));

/** The head of a page as a bot reads it: without running anything. */
export const readHead = (html) => {
  const head = html.slice(0, html.indexOf('</head>')).replace(/<!--[\s\S]*?-->|<noscript>[\s\S]*?<\/noscript>/g, '');
  const metas = [...head.matchAll(/<meta\b[^>]*>/g)].map(([tag]) => attributesOf(tag));
  const all = (name) => metas.filter((meta) => (meta.property || meta.name) === name).map(({ content }) => content);
  return {
    titles: [...head.matchAll(/<title>([\s\S]*?)<\/title>/g)].map(([, text]) => decoded(text)),
    all,
    get: (name) => all(name)[0],
    links: [...head.matchAll(/<link\b[^>]*>/g)].map(([tag]) => attributesOf(tag)),
    data: [...head.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(([, json]) => json),
  };
};

const ONCE = [
  'description', 'og:title', 'og:description', 'og:url', 'og:type', 'og:image', 'og:image:type', 'og:image:width',
  'og:image:height', 'og:image:alt', 'og:site_name', 'og:locale', 'twitter:card', 'twitter:title',
  'twitter:description', 'twitter:image', 'twitter:image:alt', 'theme-color',
];

const nodesIn = (value) => {
  if (Array.isArray(value)) return value.flatMap(nodesIn);
  if (!value || typeof value !== 'object') return [];
  return [value, ...Object.values(value).flatMap(nodesIn)];
};

const NEEDED = {
  BlogPosting: ['headline', 'image', 'datePublished', 'dateModified', 'author', 'url'],
  Article: ['headline', 'image', 'author', 'mainEntityOfPage'],
  BreadcrumbList: ['itemListElement'],
  Person: ['name', 'url'],
  WebSite: ['name', 'url'],
  ProfilePage: ['mainEntity'],
  CollectionPage: ['name', 'url'],
};

const problemsOfData = (json) => {
  let graph;
  try {
    graph = JSON.parse(json);
  } catch {
    return ['its structured data is no JSON'];
  }
  if (graph['@context'] !== 'https://schema.org') return ['its structured data has no context'];
  const problems = [];
  const nodes = nodesIn(graph);
  for (const node of nodes) {
    const [type] = [node['@type']].flat();
    INVENTED.filter((name) => name in node).forEach((name) => problems.push(`its structured data claims ${name}`));
    // Only a pointer to a node that is described elsewhere.
    if (!type || (node['@id'] && Object.keys(node).length < 3)) continue;
    // Inside a list a post is named by its headline alone.
    const listed = nodes.some(({ blogPost }) => blogPost?.includes?.(node));
    if (!listed) (NEEDED[type] || []).filter((name) => !node[name]).forEach((name) => problems.push(`${type} has no ${name}`));
    Object.entries(node).forEach(([name, value]) => {
      if (/^date/.test(name) && Number.isNaN(Date.parse(value))) problems.push(`${type} has a ${name} that is no date`);
      if (['url', 'item', 'image'].includes(name) && typeof value === 'string' && !value.startsWith('https://') && !value.startsWith('http://')) problems.push(`${type} has a ${name} that is no address`);
    });
  }
  return problems;
};

const bodyOf = (html) => html.slice(html.indexOf('<div id="page-text">'));
const headingsIn = (body) => [...body.matchAll(/<h([1-6])\b/g)].map(([, level]) => Number(level));
const linksIn = (body) =>
  [...body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(([tag, attributes, words]) => ({
    tag, attributes, said: words.replace(/<img\b[^>]*alt="([^"]*)"[^>]*>/g, '$1').replace(/<[^>]*>/g, '').trim(),
  }));

/** `url`: the address of the page, null for one without. `noindex`: whether search leaves it out. */
export const problemsOf = ({ url, html, noindex = false }) => {
  const problems = [];
  const { titles, all, get, links, data } = readHead(html);
  const say = (condition, words) => condition && problems.push(words);

  const [title = ''] = titles;
  say(titles.length !== 1, `has ${titles.length} titles`);
  say(title.length < TITLE[0] || title.length > TITLE[1], `title of ${title.length} characters: ${title}`);
  ONCE.filter((name) => url || name !== 'og:url').forEach((name) => say(all(name).length !== 1 || !get(name), `has ${all(name).length} ${name}`));
  const description = get('description') || '';
  say(description.length < DESCRIPTION[0] || description.length > DESCRIPTION[1], `description of ${description.length} characters: ${description}`);
  ['og:title', 'twitter:title'].forEach((name) => say(get(name) !== title, `${name} is not its title`));
  ['og:description', 'twitter:description'].forEach((name) => say(get(name) !== description, `${name} is not its description`));

  const canonical = links.filter(({ rel }) => rel === 'canonical').map(({ href }) => href);
  if (url) {
    say(canonical.length !== 1 || canonical[0] !== url, `canonical is ${canonical.join(' and ') || 'missing'}`);
    say(get('og:url') !== url, `og:url is ${get('og:url')}`);
  } else say(canonical.length, 'has a canonical without an address of its own');
  say(/noindex/.test(all('robots').join(' ')) !== noindex, noindex ? 'is not kept out of search' : 'is kept out of search');

  const image = get('og:image') || '';
  say(!image.startsWith('https://') && !/^http:\/\/(?:localhost|127\.)/.test(image), `picture without a whole https address: ${image}`);
  say(/\.(?:webp|svg|avif)$/i.test(image), `several apps do not show this picture: ${image}`);
  say(get('twitter:image') !== image, 'twitter:image is another picture');
  say(get('twitter:card') !== 'summary_large_image', 'has a small card on X');

  say(!noindex && !data.length, 'has no structured data');
  data.forEach((json) => problems.push(...problemsOfData(json)));

  const body = bodyOf(html);
  const headings = headingsIn(body);
  say(headings.filter((level) => level === 1).length !== 1, `has ${headings.filter((level) => level === 1).length} h1 headings`);
  [...body.matchAll(/<img\b[^>]*>/g)].forEach(([tag]) => say(!/\salt="/.test(tag), `a picture without alt: ${tag.slice(0, 90)}`));
  linksIn(body).forEach(({ attributes, said }) => say(!said, `a link without words: ${attributes.trim()}`));
  return problems;
};

/** What could be said better. In a text of the owner it is no reason to hold back a release. */
export const adviceOf = (html) => {
  const body = bodyOf(html);
  const headings = headingsIn(body);
  return [
    ...headings.flatMap((level, i) => (i && level - headings[i - 1] > 1 ? [`jumps from h${headings[i - 1]} to h${level}`] : [])),
    ...linksIn(body)
      .filter(({ said }) => /^(?:click here|here|more|read more|link)$/i.test(said))
      .map(({ tag }) => `a link that does not say where to: ${tag.slice(0, 90)}`),
  ];
};

/** What two pages must not share. `pages`: `{ path, html }`. */
export const problemsAcross = (pages, names = ['title', 'description', 'picture']) => {
  const problems = [];
  const heads = pages.map(({ path, html }) => ({ path, head: readHead(html) }));
  const values = { title: ({ titles }) => titles[0], description: ({ get }) => get('description'), picture: ({ get }) => get('og:image') };
  names.forEach((name) => {
    const of = values[name];
    const seen = new Map();
    heads.forEach(({ path, head }) => {
      const value = of(head);
      if (value && seen.has(value)) problems.push(`${path} has the same ${name} as ${seen.get(value)}`);
      else seen.set(value, path);
    });
  });
  return problems;
};

/** Width and height of a JPEG or PNG, or null. */
export const sizeOf = (bytes) => {
  if (bytes.readUInt32BE(0) === 0x89504e47) return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (bytes.readUInt16BE(0) !== 0xffd8) return null;
  let at = 2;
  while (at < bytes.length - 9) {
    const marker = bytes[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
};

export const problemsOfPicture = (bytes) => {
  const size = sizeOf(bytes);
  if (!size) return ['its picture is no JPEG or PNG'];
  const problems = [];
  if (size.width !== 1200 || size.height !== 630) problems.push(`its picture is ${size.width} by ${size.height}`);
  if (bytes.length > MOST_BYTES) problems.push(`its picture has ${Math.round(bytes.length / 1024)} KB`);
  return problems;
};
