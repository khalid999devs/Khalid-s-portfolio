'use strict';

const sanitizeHtml = require('sanitize-html');
const { storedImageSize } = require('./imageSize');
const { cut } = require('./plainText');
const { blockTags, BLOCK_ATTRIBUTES } = require('./postBlocks');

// Turns whatever HTML arrives into the HTML a post may hold.
//
// sanitize-html decides what is safe. A second step then puts it in order, so
// the public page can rely on the shape: only blocks at the top, a picture
// always alone in a figure, code without markup, no empty paragraphs.

const PICTURE = /^\/?(uploads\/posts\/[1-9]\d{0,9}\/postPicture_[0-9a-f]{32}\.(?:png|jpeg|webp|gif))$/;
const LANGUAGE = /^language-[a-z0-9+#.-]{1,24}$/;
const LINK_PROTOCOLS = ['http:', 'https:', 'mailto:'];
const ALT_LENGTH = 320;
const WORDS_A_MINUTE = 220;

const linkTarget = (href) => {
  const target = String(href ?? '').trim();
  try {
    return LINK_PROTOCOLS.includes(new URL(target).protocol) ? target : null;
  } catch {
    return null;
  }
};

const link = (tagName, { href }) => {
  const target = linkTarget(href);
  return { tagName: 'a', attribs: target ? { href: target } : {} };
};

const picture = (tagName, { src, alt }) => {
  const stored = PICTURE.exec(String(src ?? '').trim())?.[1];
  const words = cut(String(alt ?? '').trim(), ALT_LENGTH);
  return { tagName: 'img', attribs: stored ? { src: stored, alt: words } : {} };
};

const code = (tagName, attribs) => {
  const language = String(attribs.class ?? '').split(/\s+/).find((name) => LANGUAGE.test(name));
  return { tagName: 'code', attribs: language ? { class: language } : {} };
};

const RULES = {
  allowedTags: [
    'p', 'h2', 'h3', 'strong', 'em', 'u', 's', 'code', 'pre', 'ul', 'ol', 'li',
    'blockquote', 'hr', 'br', 'a', 'figure', 'img', 'figcaption',
    'aside', 'section', 'details', 'summary', 'table', 'tr', 'th', 'td',
  ],
  allowedAttributes: { a: ['href'], code: ['class'], img: ['src', 'alt'], ...BLOCK_ATTRIBUTES },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowProtocolRelative: false,
  // Dropped with everything inside. Any other unknown tag keeps its words.
  nonTextTags: [
    'script', 'style', 'textarea', 'option', 'noscript', 'title', 'iframe',
    'object', 'svg', 'math', 'template', 'video', 'audio',
  ],
  nestingLimit: 40,
  transformTags: {
    a: link,
    img: picture,
    code,
    b: 'strong', i: 'em', strike: 's', del: 's', ins: 'u',
    h1: 'h2', h4: 'h3', h5: 'h3', h6: 'h3',
    div: 'p', article: 'p', dt: 'p', dd: 'p', caption: 'p',
    ...blockTags,
  },
};

// Nothing shows them, and XML cannot hold them. The direction marks and joiners of a script stay.
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const VOID = new Set(['br', 'hr', 'img']);
const MARKS = new Set(['strong', 'em', 'u', 's']);
const INLINE = new Set([...MARKS, 'code', 'a', 'br']);

/** The sanitised HTML as a tree. It is well formed, so two patterns read it. */
const parse = (html) => {
  const root = { tag: null, children: [] };
  const open = [root];

  for (const [token, closing, tag, attributes] of html.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>|[^<]+/g)) {
    if (!tag) {
      open.at(-1).children.push({ text: token });
    } else if (closing) {
      if (open.length > 1) open.pop();
    } else {
      const node = { tag, children: [], attributes: {} };
      for (const [, name, value] of attributes.matchAll(/([a-z-]+)="([^"]*)"/g)) {
        node.attributes[name] = value;
      }
      open.at(-1).children.push(node);
      if (!VOID.has(tag)) open.push(node);
    }
  }
  return root.children;
};

const hasBlock = (node) =>
  node.tag !== undefined && (!INLINE.has(node.tag) || node.children.some(hasBlock));

const plain = (nodes) =>
  nodes.map((node) => node.text ?? (node.tag === 'br' ? '\n' : plain(node.children))).join('');

const isBlank = (html) => html.replace(/<[^>]*>|&nbsp;|\s/g, '') === '';

const inline = (nodes) =>
  nodes
    .map((node) => {
      if (node.text !== undefined) return node.text;
      if (node.tag === 'br') return '<br>';

      const inner = node.tag === 'code' ? plain(node.children) : inline(node.children);
      if (inner === '') return '';
      if (node.tag === 'code' || MARKS.has(node.tag)) return `<${node.tag}>${inner}</${node.tag}>`;
      if (node.tag === 'a' && node.attributes.href) return `<a href="${node.attributes.href}">${inner}</a>`;
      return inner;
    })
    .join('');

// The end is looked for from the start of a run only, see plainText.js.
const line = (nodes) => inline(nodes).replace(/^(?:\s|<br>)+|(?<!\s|<br>)(?:\s|<br>)+$/g, '');

const picturesIn = (nodes) =>
  nodes.flatMap((node) =>
    node.tag === 'img' ? [node].filter((img) => img.attributes.src) : picturesIn(node.children ?? [])
  );

/** The words of a table cell: its paragraphs and lists as lines. */
const cellWords = (nodes) => {
  const found = [];
  let run = [];
  const endRun = () => {
    found.push(line(run));
    run = [];
  };
  for (const node of nodes) {
    if (!hasBlock(node)) run.push(node);
    else {
      endRun();
      if (node.tag === 'pre') found.push(...plain(node.children).split('\n'));
      else if (node.children) found.push(cellWords(node.children));
    }
  }
  endRun();
  return found.filter((html) => !isBlank(html)).join('<br>');
};

const inside = (nodes, tag) =>
  nodes.flatMap((node) => {
    if (node.tag === tag) return [node];
    return node.tag === 'table' ? [] : inside(node.children ?? [], tag);
  });

// More would not fit any screen. What is over goes into the last one.
const MOST_COLUMNS = 12;

const tableRows = (table) =>
  inside(table.children, 'tr')
    .map(({ children }) => {
      const cells = children.filter(({ tag }) => tag === 'th' || tag === 'td');
      const words = cells.map((cell) => cellWords(cell.children));
      const over = words.splice(MOST_COLUMNS - 1);
      return { head: cells.some(({ tag }) => tag === 'th'), words: [...words, ...(over.length ? [over.filter(Boolean).join('<br>')] : [])] };
    })
    .filter(({ words }) => words.length > 0);

// What the editor allows in there as well, see components/Admin/Blog/nodes.
const IN_CALLOUT = /^<(?:p|ul|ol)(?! data-kind="button")/;
const IN_FOLD = /^<(?:p|ul|ol|pre|figure|blockquote)(?! data-kind="button")/;
const PICTURE_FIGURE = /^<figure[^>]*><img/;

const write = (nodes, sizes) => {
  /** `html` with the blocks that may stand in there, the others below it. */
  const holding = (children, allowed, wrap) => {
    const all = blocks(children);
    const kept = all.filter((html) => allowed.test(html));
    return [...wrap(kept.join('')), ...all.filter((html) => !kept.includes(html))];
  };

  const figure = (img, caption, wide) => {
    const { src, alt = '' } = img.attributes;
    const size = sizes.get(src);
    const space = size ? ` width="${size.width}" height="${size.height}"` : '';
    const words = caption ? `<figcaption>${caption}</figcaption>` : '';
    return `<figure${wide ? ' data-size="wide"' : ''}><img src="${src}" alt="${alt}"${space}>${words}</figure>`;
  };

  const blocks = (children) => {
    const out = [];
    let run = [];
    const endRun = () => {
      const html = line(run);
      if (!isBlank(html)) out.push(`<p>${html}</p>`);
      run = [];
    };

    for (const node of children) {
      if (!hasBlock(node)) {
        run.push(node);
        continue;
      }
      endRun();
      out.push(...block(node));
    }
    endRun();
    return out;
  };

  const block = ({ tag, children, attributes }) => {
    if (tag === 'hr') return ['<hr>'];
    if (tag === 'p' && attributes['data-kind'] === 'button') {
      const [target] = inside(children, 'a').filter((link) => link.attributes.href);
      const label = plain(children).replace(/\s+/g, ' ').trim();
      if (target && !isBlank(label)) {
        return [`<p data-kind="button"><a href="${target.attributes.href}">${label}</a></p>`];
      }
    }
    if (tag === 'aside') {
      return holding(children, IN_CALLOUT, (inner) => (inner ? [`<aside data-kind="${attributes['data-kind']}">${inner}</aside>`] : []));
    }
    if (tag === 'details') {
      const summary = children.find((child) => child.tag === 'summary');
      const title = summary ? plain(summary.children).replace(/\s+/g, ' ').trim() : '';
      return holding(children.filter((child) => child !== summary), IN_FOLD, (inner) =>
        inner || !isBlank(title) ? [`<details><summary>${title || 'More'}</summary>${inner}</details>`] : []
      );
    }
    if (tag === 'section') {
      return holding(children, PICTURE_FIGURE, (inner) =>
        inner.split('<img').length > 2 ? [`<section data-kind="pictures">${inner}</section>`] : [inner].filter(Boolean)
      );
    }
    if (tag === 'table') {
      const rows = tableRows({ children });
      const width = Math.max(0, ...rows.map(({ words }) => words.length));
      const written = rows.map(({ head, words }, index) => {
        const cell = index === 0 && head ? 'th' : 'td';
        const all = Array.from({ length: width }, (_, column) => `<${cell}>${words[column] ?? ''}</${cell}>`);
        return `<tr>${all.join('')}</tr>`;
      });
      return [
        ...blocks(children.filter((child) => child.tag !== 'tr')),
        ...(isBlank(written.join('')) ? [] : [`<table>${written.join('')}</table>`]),
        ...picturesIn(inside(children, 'tr')).map((img) => figure(img)),
      ];
    }
    if (tag === 'img') return attributes.src ? [figure({ attributes })] : [];

    if (tag === 'h2' || tag === 'h3') {
      const words = line(children);
      return [
        ...(isBlank(words) ? [] : [`<${tag}>${words}</${tag}>`]),
        ...picturesIn(children).map((img) => figure(img)),
      ];
    }

    if (tag === 'pre') {
      const words = plain(children).replace(/\n+$/, '');
      const language = children.find((child) => child.tag === 'code')?.attributes.class;
      const open = language ? `<code class="${language}">` : '<code>';
      const extra = ['data-file', 'data-lines']
        .filter((name) => attributes[name])
        .map((name) => ` ${name}="${attributes[name]}"`)
        .join('');
      return words.trim() ? [`<pre${extra}>${open}${words}</code></pre>`] : [];
    }

    if (tag === 'ul' || tag === 'ol') {
      const todo = attributes['data-kind'] === 'todo';
      const items = children
        .filter((child) => child.tag || child.text.trim())
        .map((child) => {
          const inner = blocks(child.tag === 'li' ? child.children : [child]);
          // The words of an item need no paragraph, unless it has several.
          const single = inner.filter((html) => html.startsWith('<p>')).length === 1;
          const words = inner.map((html) => (single ? html.replace(/^<p>(.*)<\/p>$/s, '$1') : html)).join('');
          const done = todo ? ` data-done="${child.attributes?.['data-done'] === 'true'}"` : '';
          return words && `<li${done}>${words}</li>`;
        })
        .filter(Boolean);
      return items.length ? [`<${tag}${todo ? ' data-kind="todo"' : ''}>${items.join('')}</${tag}>`] : [];
    }

    if (tag === 'blockquote') {
      const inner = blocks(children).join('');
      return inner ? [`<blockquote>${inner}</blockquote>`] : [];
    }

    if (tag === 'figure') {
      const images = picturesIn(children);
      const caption = children.find((child) => child.tag === 'figcaption');
      const words = caption ? line(caption.children) : '';
      if (attributes['data-video']) {
        const below = words ? `<figcaption>${words}</figcaption>` : '';
        return [`<figure data-video="${attributes['data-video']}">${below}</figure>`];
      }
      const wide = images.length === 1 && attributes['data-size'] === 'wide';
      const rest = children.filter((child) => child !== caption && !picturesIn([child]).length);
      return [
        ...images.map((img, index) => figure(img, index === images.length - 1 ? words : '', wide)),
        ...blocks(rest),
      ];
    }

    return blocks(children);
  };

  return blocks(nodes).join('');
};

const ENTITIES = { '&nbsp;': ' ', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&amp;': '&' };

/** The words of a cleaned body, blocks separated by a space. */
const postText = (html) =>
  html
    .replace(/<\/(?:p|h2|h3|li|pre|blockquote|figcaption|summary|th|td)>|<br>|<hr>/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:nbsp|lt|gt|quot|#39|amp);/g, (entity) => ENTITIES[entity])
    .replace(/\s+/g, ' ')
    .trim();

const readingMinutes = (text) => {
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu)?.length ?? 0;
  return Math.ceil(words / WORDS_A_MINUTE);
};

/** What a post opens with: its paragraphs, without headings, lists and code. */
const openingText = (html) => {
  const paragraphs = html
    .replace(/<(blockquote|ul|ol|figure|pre|aside|details|section|table)\b[^>]*>[\s\S]*?<\/\1>/g, '')
    .match(/<p>[\s\S]*?<\/p>/g);
  return postText(paragraphs?.join('') ?? '') || postText(html);
};

/** The first words, cut at the end of one. */
const excerpt = (text, limit = 180) => {
  if (text.length <= limit) return text;
  return `${cut(text, limit - 1).replace(/[\s,.;:]+\S*$/, '')}…`;
};

/** `{ html, text, minutes }`: the body as it is stored, its words and their reading time. */
const cleanPostBody = async (raw) => {
  const tree = parse(sanitizeHtml(String(raw ?? '').replace(CONTROL, ''), RULES));

  const sizes = new Map();
  for (const { attributes } of picturesIn(tree)) {
    sizes.set(attributes.src, await storedImageSize(attributes.src));
  }

  const html = write(tree, sizes);
  const text = postText(html);
  return { html, text, minutes: readingMinutes(text) };
};

module.exports = { cleanPostBody, openingText, readingMinutes, excerpt };
