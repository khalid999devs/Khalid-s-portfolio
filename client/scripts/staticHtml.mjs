// Turns what React renders into plain HTML: the words, links and pictures of a
// page without its layout, controls and drawings.

const VOID = new Set(['area', 'br', 'col', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const BLOCKS = new Set([
  'main', 'nav', 'header', 'footer', 'section', 'article', 'blockquote', 'figure', 'figcaption',
  'h1', 'h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'div', 'pre',
  'aside', 'details', 'summary', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);
const KEPT = new Set([...BLOCKS, 'a', 'img', 'br', 'strong', 'em', 'code', 'time']);
// Nothing in here can be used or seen without the app.
const LEFT_OUT = new Set([
  'title', 'meta', 'link', 'style', 'script', 'noscript', 'template', 'svg', 'canvas', 'video', 'audio',
  'iframe', 'button', 'input', 'select', 'textarea', 'fieldset', 'label', 'output', 'dialog',
]);
const ATTRIBUTES = { a: ['href'], time: ['datetime'], img: ['src', 'srcset', 'sizes', 'alt', 'width', 'height'] };

const TOKEN = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
const ATTRIBUTE = /([^\s=]+)(?:="([^"]*)")?/g;

/** A tree of `{ tag, attributes, children }` and strings. Only for well-formed HTML. */
export const parse = (html) => {
  const root = { tag: '', attributes: {}, children: [] };
  const open = [root];
  for (const [, closing, name, attributes, , text] of html.matchAll(TOKEN)) {
    const parent = open.at(-1);
    if (text !== undefined) parent.children.push(text);
    else if (closing) {
      if (open.length > 1 && open.at(-1).tag === name.toLowerCase()) open.pop();
    } else if (name) {
      const node = {
        tag: name.toLowerCase(),
        attributes: Object.fromEntries(
          [...attributes.matchAll(ATTRIBUTE)].map(([, key, value]) => [key.toLowerCase(), value ?? ''])
        ),
        children: [],
      };
      parent.children.push(node);
      if (!VOID.has(node.tag)) open.push(node);
    }
  }
  return root;
};

export const find = (node, wanted) =>
  (node.children || []).flatMap((child) =>
    typeof child === 'string' ? [] : [...(wanted(child) ? [child] : []), ...find(child, wanted)]
  );

export const textOf = (node) =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');

// Text never has a line break of its own, see print().
const hasBlock = (part) => part.includes('\n');

// Side by side on the page, so they need a space here.
const joined = (children) =>
  children
    .map((child, i) => {
      const part = print(child);
      const beside = typeof child !== 'string' && i > 0 && typeof children[i - 1] !== 'string';
      return part && beside ? ` ${part}` : part;
    })
    .join('');

// The spaces of code count, and toStaticHtml() would pull them together.
const asWritten = (text) => text.trimEnd().replace(/\n/g, '&#10;').replace(/ (?= )|(?<=&#10;) /g, '&#32;');

const isReadout = ({ tag, children }) =>
  (tag === 'li' || tag === 'p') &&
  children.some((child) => /\bsr-only\b/.test(child.attributes?.class || ''));

const print = (node) => {
  if (typeof node === 'string') return node.replace(/\s+/g, ' ');
  const { tag, attributes, children } = node;
  if (LEFT_OUT.has(tag) || attributes['aria-hidden'] === 'true' || attributes.role === 'alert') return '';
  // What changes as the visitor plays, a clock, and a jump inside the page.
  if ((tag === 'dl' && attributes['aria-live']) || isReadout(node)) return '';
  if (tag === 'a' && attributes.href?.startsWith('#')) return '';
  if (children.some((child) => child.tag === 'time' && !child.attributes.datetime)) return '';
  if (tag === 'pre') return `\n<pre>${asWritten(textOf(node))}</pre>\n`;

  if (tag === 'img') {
    if (!attributes.src || attributes.src.startsWith('data:')) return '';
  } else if (tag === 'br') return '<br />';

  const all = joined(children);
  let inner = all.trim();
  // Letters drawn one by one, or as decoration, carry their words in the label.
  const label = attributes['aria-label'];
  if (label && (/^(h[1-4]|p)$/.test(tag) || (tag === 'a' && !inner))) inner = label;
  // An empty cell still holds its place in the row.
  if (!inner && !['img', 'td', 'th'].includes(tag)) return '';

  const kept = KEPT.has(tag) ? tag : '';
  const shown = (ATTRIBUTES[kept] || [])
    .filter((name) => attributes[name] !== undefined)
    .map((name) => ` ${name}="${attributes[name]}"`)
    .join('');
  if (kept === 'img') return `<img${shown} loading="lazy" />`;
  if (kept === 'div') return hasBlock(all) ? `\n${inner}\n` : `\n<p>${inner}</p>\n`;
  if (!kept) return BLOCKS.has(tag) ? `\n${inner}\n` : all;
  return BLOCKS.has(tag) ? `\n<${tag}>${inner}</${tag}>\n` : `<${tag}${shown}>${inner}</${tag}>`;
};

export const toStaticHtml = (html) =>
  joined(parse(html).children).replace(/\s*\n\s*/g, '\n').replace(/ {2,}/g, ' ').trim();
