// The body of a post as data: safe blocks, its headings and its pictures.
import { decoded, textOf, treeOf } from '../../utils/present.js';

const OWN_PICTURE = /^\/?(uploads\/posts\/[\w./-]+)$/;

const read = (text, name) => {
  const value = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(text);
  return value ? decoded(value[1] ?? value[2]) : '';
};

/** '2,4-6' as [[2, 2], [4, 6]]. */
export const marksOf = (lines) =>
  [...lines.matchAll(/(\d+)(?:-(\d+))?/g)]
    .map(([, from, to]) => [Number(from), Number(to ?? from)])
    .filter(([from, to]) => from > 0 && to >= from);

const VIDEO = /^[\w-]{11}$/;

// What the blocks say about themselves, see server/utils/postBlocks.js.
const more = (tag, attributes) => {
  const data = (name) => read(attributes, `data-${name}`);
  if (tag === 'code') return { language: /(?:^|\s)language-([\w+#-]+)/.exec(read(attributes, 'class'))?.[1] || '' };
  if (tag === 'pre') return { file: data('file'), marks: marksOf(data('lines')) };
  if (tag === 'li') return data('done') ? { done: data('done') === 'true' } : undefined;
  if (tag === 'figure') return { video: VIDEO.test(data('video')) ? data('video') : '', wide: data('size') === 'wide' };
  if (['p', 'ul', 'aside', 'section'].includes(tag)) return data('kind') ? { kind: data('kind') } : undefined;
  if (tag !== 'img') return undefined;
  const src = OWN_PICTURE.exec(read(attributes, 'src'))?.[1] || '';
  return {
    src: src.includes('..') ? '' : src,
    alt: read(attributes, 'alt'),
    width: Number(read(attributes, 'width')) || undefined,
    height: Number(read(attributes, 'height')) || undefined,
  };
};

const find = (node, tag) => {
  if (typeof node === 'string') return null;
  if (node.tag === tag) return node;
  for (const child of node.children) {
    const found = find(child, tag);
    if (found) return found;
  }
  return null;
};

// Only small letters, which is what hooks/usePageScroll.js opens an address at.
const nameOf = (text, taken) => {
  const plain = text.toLowerCase().replace(/[^a-z]/g, '').slice(0, 40) || 'part';
  let name = plain;
  for (let i = 0; taken.has(name); i += 1) name = plain + 'bcdefghijklmnopqrstuvwxyz'[i % 25].repeat(1 + Math.floor(i / 25));
  taken.add(name);
  return name;
};

const all = (node, tag) =>
  typeof node === 'string' ? [] : node.tag === tag ? [node] : node.children.flatMap((child) => all(child, tag));

/**
 * { blocks, headings, pictures }. A block is a node of `treeOf`. Headings get an
 * `id`, and a figure with a picture of its own becomes { tag: 'figure', picture }.
 * A block that holds others has them in `blocks`.
 */
export const articleOf = (html) => {
  const taken = new Set();
  const headings = [];
  const pictures = [];

  const pictureOf = (img, caption) => {
    if (!img?.src) return null;
    const picture = { url: img.src, alt: img.alt, width: img.width, height: img.height, caption };
    pictures.push(picture);
    return picture;
  };
  const captionOf = (node) => {
    const caption = find(node, 'figcaption');
    return caption ? textOf(caption).trim() : '';
  };

  const blockOf = (node) => {
    if (typeof node === 'string') return node.trim() && { tag: 'p', children: [node.trim()] };
    const { tag } = node;

    if (tag === 'figure' && node.video) return { tag: 'video', id: node.video, caption: captionOf(node) };
    if (tag === 'figure' || tag === 'img') {
      const picture = pictureOf(find(node, 'img'), captionOf(node));
      return picture && { tag: 'figure', children: [], picture, ...(node.wide && { wide: true }) };
    }
    if (tag === 'section' && node.kind === 'pictures') {
      const row = all(node, 'figure').map((figure) => pictureOf(find(figure, 'img'), captionOf(figure))).filter(Boolean);
      return row.length > 0 && { tag: 'pictures', pictures: row };
    }
    if (tag === 'pre') {
      const code = find(node, 'code');
      const text = textOf(code || node).replace(/^\n+|\s+$/g, '');
      return text && { tag: 'pre', children: [], text, language: code?.language || '', ...(node.file && { file: node.file }), ...(node.marks.length > 0 && { marks: node.marks }) };
    }
    if (tag === 'aside') return { tag: 'aside', kind: node.kind, blocks: blocksOf(node.children) };
    if (tag === 'details') {
      const summary = find(node, 'summary');
      return {
        tag: 'details',
        title: summary ? textOf(summary).trim() : 'More',
        blocks: blocksOf(node.children.filter((child) => child !== summary)),
      };
    }
    if (tag === 'table') {
      const rows = all(node, 'tr').map(({ children }) => children.filter((cell) => cell.tag === 'th' || cell.tag === 'td'));
      return rows.length > 0 && { tag: 'table', head: rows[0].some((cell) => cell.tag === 'th'), rows };
    }
    if (tag === 'p' && node.kind === 'button' && find(node, 'a')) return { tag: 'button', children: [find(node, 'a')] };

    const text = textOf(node).trim();
    if (!text && tag !== 'hr') {
      // A picture in a paragraph of its own.
      const picture = pictureOf(find(node, 'img'), '');
      return picture && { tag: 'figure', children: [], picture };
    }
    return node;
  };
  const blocksOf = (nodes) => nodes.map(blockOf).filter(Boolean);

  const said = blocksOf(treeOf(html ?? '', more));
  // Nothing may be skipped after the h1, so a smaller heading before the first h2 moves up.
  const first = said.findIndex(({ tag }) => tag === 'h2');
  const blocks = said.map((block, i) => (block.tag === 'h3' && (first < 0 || i < first) ? { ...block, tag: 'h2' } : block)).map((block) => {
    if (block.tag !== 'h2' && block.tag !== 'h3') return block;
    const text = textOf(block).trim();
    const id = nameOf(text, taken);
    if (block.tag === 'h2') headings.push({ id, text });
    return { ...block, id };
  });
  return { blocks, headings, pictures };
};

/** The words a block shows, for the build to check that none is missing on the page. */
export const wordsIn = (block) =>
  [
    block.text,
    block.title,
    block.caption,
    block.picture?.caption,
    ...(block.pictures ?? []).map(({ caption }) => caption),
    ...(block.children ?? []).map(textOf),
    ...(block.rows ?? []).flat().map(textOf),
    ...(block.blocks ?? []).map(wordsIn),
  ]
    .filter(Boolean)
    .join(' ');

const LONG_MINUTES = 4;
/** Whether a post is long enough to need a list of what is in it. */
export const needsContents = ({ minutes }, headings) => minutes >= LONG_MINUTES && headings.length > 2;
