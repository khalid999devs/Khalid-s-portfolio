import { languageKey } from './languages.js';
import { videoFrom } from '../../../utils/youtube.js';

// HTML from the clipboard, brought down to what a post can hold. Word, Google
// Docs and Notion each write it in their own way, mostly as styled spans.

const DROPPED = 'script, style, meta, link, title, template, noscript, iframe, object, svg, input, button, select, xml';
const BLOCKS = 'p, h1, h2, h3, h4, h5, h6, ul, ol, li, blockquote, pre, table, tr, td, th, div, section, article, figure, details, aside, hr, img';

// The server keeps this many, see MOST_COLUMNS in server/utils/postBody.js.
const MOST_COLUMNS = 12;

const rename = (element, tag) => {
  const next = element.ownerDocument.createElement(tag);
  next.append(...element.childNodes);
  element.replaceWith(next);
  return next;
};

const unwrap = (element) => element.replaceWith(...element.childNodes);
const each = (root, selector, work) => root.querySelectorAll(selector).forEach(work);

const isBold = (style) => style.fontWeight === 'bold' || Number(style.fontWeight) >= 600;

/** Styled spans as the tags they stand for. Google Docs and Word use nothing else. */
const readStyles = (root) => {
  // Google Docs puts everything it copies into a <b> that is not bold.
  each(root, 'b, strong', (element) => {
    if (/^(?:normal|[1-4]00)$/.test(element.style.fontWeight)) unwrap(element);
  });
  each(root, 'span, font', (element) => {
    const { style } = element;
    const line = `${style.textDecoration} ${style.textDecorationLine}`;
    const marks = [
      isBold(style) && !element.closest('h1, h2, h3, h4, h5, h6') && 'strong',
      style.fontStyle === 'italic' && 'em',
      line.includes('line-through') && 's',
      line.includes('underline') && !element.closest('a') && !element.querySelector('a') && 'u',
    ].filter(Boolean);
    marks.forEach((tag) => {
      const mark = root.ownerDocument.createElement(tag);
      mark.append(...element.childNodes);
      element.append(mark);
    });
    unwrap(element);
  });
};

/** Word writes a list as paragraphs that start with a drawn bullet or number. */
const readWordLists = (root) => {
  let open = [];
  each(root, 'p', (paragraph) => {
    const level = Number(/mso-list:[^;]*level(\d)/i.exec(paragraph.getAttribute('style') ?? '')?.[1] ?? 0);
    if (!level) {
      open = [];
      return;
    }

    const sign = [...paragraph.querySelectorAll('span')].find((span) =>
      /mso-list:\s*ignore/i.test(span.getAttribute('style') ?? '')
    );
    const tag = /^\s*(?:\d+|[a-z]|[ivx]+)[.)]/i.test(sign?.textContent ?? '') ? 'ol' : 'ul';
    sign?.remove();

    open = open.slice(0, level);
    if (paragraph.previousElementSibling !== open[0]) open = [];
    while (open.length < level) {
      const list = root.ownerDocument.createElement(tag);
      const parent = open.at(-1);
      if (!parent) paragraph.before(list);
      else (parent.lastElementChild ?? parent.appendChild(root.ownerDocument.createElement('li'))).append(list);
      open.push(list);
    }
    const item = root.ownerDocument.createElement('li');
    item.append(...paragraph.childNodes);
    open.at(-1).append(item);
    paragraph.remove();
  });
};

const readHeadings = (root) => {
  // One h1 is the title of the document. Several are its parts.
  const down = root.querySelectorAll('h1').length > 1 ? 1 : 0;
  each(root, 'h1, h2, h3, h4, h5, h6', (heading) => {
    each(heading, 'b, strong', unwrap);
    const level = Math.min(3, Math.max(2, Number(heading.tagName[1]) + down));
    if (heading.textContent.trim() || heading.querySelector('img')) rename(heading, `h${level}`);
    else heading.remove();
  });
};

const CELL_BLOCKS = 'p, div, li, h1, h2, h3, h4, h5, h6, pre, blockquote';

/** A cell holds lines of text. What stood in blocks of its own gets a line of its own. */
const flatCell = (cell) => {
  each(cell, CELL_BLOCKS, (block) => {
    if (block.nextSibling || block.parentElement !== cell) block.append(cell.ownerDocument.createElement('br'));
  });
  each(cell, `${CELL_BLOCKS}, ul, ol`, unwrap);
  while (cell.lastChild && (cell.lastChild.nodeName === 'BR' || !cell.lastChild.textContent.trim()) && cell.lastChild.nodeName !== 'IMG') cell.lastChild.remove();
};

/** Tables without joined cells, all rows equally long. A table of one cell is only a frame. */
const readTables = (root) =>
  each(root, 'table', (table) => {
    if (table.parentElement?.closest('table')) {
      unwrap(table);
      return;
    }
    const document = root.ownerDocument;
    const rows = [...table.querySelectorAll('tr')].filter((row) => row.closest('table') === table && row.children.length);
    const cells = rows.map((row) => [...row.children]);
    const pictures = [...table.querySelectorAll('img')];
    if (rows.length < 2 && (cells[0]?.length ?? 0) < 2) {
      const frame = document.createElement('div');
      frame.append(...(cells[0]?.[0]?.childNodes ?? []));
      table.replaceWith(frame);
      return;
    }

    cells.forEach((row) => row.forEach(flatCell));
    const width = Math.min(MOST_COLUMNS, Math.max(...cells.map((row) => row.reduce((sum, { colSpan }) => sum + colSpan, 0))));
    const head = cells[0].every((cell) => cell.tagName === 'TH') || Boolean(table.querySelector('thead'));
    const plain = document.createElement('table');
    cells.forEach((row, index) => {
      const line = document.createElement('tr');
      const spread = row.flatMap((cell) => [cell, ...Array.from({ length: cell.colSpan - 1 }, () => null)]);
      for (let column = 0; column < width; column += 1) {
        const next = document.createElement(index === 0 && head ? 'th' : 'td');
        next.append(...(spread[column]?.childNodes ?? []));
        line.append(next);
      }
      plain.append(line);
    });
    each(plain, 'img', (image) => image.remove());
    table.replaceWith(plain, ...pictures);
  });

/** Lists to tick, as GitHub, Notion and Google Docs write them. */
const readTodos = (root) =>
  each(root, 'li', (item) => {
    const box = item.querySelector(':scope > input[type="checkbox"], :scope > :is(p, label, span, div) > input[type="checkbox"]');
    const role = item.getAttribute('role') === 'checkbox';
    if ((!box && !role) || !item.parentElement.matches('ul')) return;
    item.dataset.done = String(box ? box.hasAttribute('checked') : item.getAttribute('aria-checked') === 'true');
    item.parentElement.dataset.kind = 'todo';
  });

/** A player somebody embedded, as a video of the post. */
const readVideos = (root) =>
  each(root, 'iframe[src]', (frame) => {
    const id = videoFrom(frame.getAttribute('src').replace(/^\/\//, 'https://'));
    if (!id) return;
    const figure = root.ownerDocument.createElement('figure');
    figure.dataset.video = id;
    frame.replaceWith(figure);
  });

const readLinks = (root) =>
  each(root, 'a', (link) => {
    let href = link.getAttribute('href') ?? '';
    try {
      const url = new URL(href);
      // Google Docs sends every link through its own page.
      if (/(^|\.)google\.[a-z.]+$/.test(url.hostname) && url.pathname === '/url') href = url.searchParams.get('q') ?? href;
      if (!['http:', 'https:', 'mailto:'].includes(new URL(href).protocol)) throw new Error('not a link');
      link.setAttribute('href', href);
    } catch {
      unwrap(link);
    }
  });

const readCode = (root) =>
  each(root, 'pre', (block) => {
    const code = block.querySelector('code');
    const names = [block, code].map((element) => `${element?.className ?? ''} ${element?.dataset.language ?? ''}`).join(' ');
    const language = /(?:language-|lang-)([\w+#-]+)/i.exec(names)?.[1] ?? block.dataset.language;
    each(block, 'br', (line) => line.replaceWith('\n'));
    const plain = root.ownerDocument.createElement('code');
    plain.textContent = block.textContent;
    if (languageKey(language)) plain.className = `language-${languageKey(language)}`;
    block.replaceChildren(plain);
  });

const KEPT = {
  a: ['href'],
  img: ['src', 'alt'],
  code: ['class'],
  figure: ['data-job', 'data-alt', 'data-video', 'data-size'],
  ol: ['start'],
  // The blocks of the editor itself, see nodes/.
  p: ['data-kind'],
  ul: ['data-kind'],
  li: ['data-done'],
  pre: ['data-file', 'data-lines'],
  aside: ['data-kind'],
  section: ['data-kind'],
};
const OWN = 'aside[data-kind], section[data-kind="pictures"]';

const finish = (root) => {
  each(root, 'div, section, article, header, footer, main, aside, dt, dd, center', (element) => {
    if (element.matches(OWN)) return;
    if (element.querySelector(BLOCKS)) unwrap(element);
    else rename(element, 'p');
  });
  // A break between two blocks is only space.
  each(root, 'br', (line) => {
    if (line.parentElement === root) line.remove();
  });
  each(root, '*', (element) => {
    const kept = KEPT[element.tagName.toLowerCase()] ?? [];
    [...element.attributes].forEach(({ name }) => {
      if (!kept.includes(name)) element.removeAttribute(name);
    });
  });
  each(root, 'p', (paragraph) => {
    const isHeld = paragraph.closest('td, th, aside, details');
    if (!isHeld && !paragraph.textContent.trim() && !paragraph.querySelector('img, figure')) paragraph.remove();
  });
};

/**
 * `takePicture(src)` gets every picture that is not one of this post and
 * returns the id of the upload that now stands for it.
 */
export const cleanPasted = (html, { isOwn, takePicture }) => {
  const root = new DOMParser().parseFromString(html, 'text/html').body;

  const comments = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
  const found = [];
  while (comments.nextNode()) found.push(comments.currentNode);
  found.forEach((comment) => comment.remove());

  readTodos(root);
  readVideos(root);
  each(root, DROPPED, (element) => element.remove());
  readWordLists(root);
  readStyles(root);
  readHeadings(root);
  readTables(root);
  readCode(root);
  readLinks(root);
  each(root, 'img', (image) => {
    const src = image.getAttribute('src') ?? '';
    const alt = image.getAttribute('alt') ?? '';
    if (isOwn(src)) return;
    // The dot that counts who opened a page or a mail.
    const isDot = [image.width, image.height].some((side) => side > 0 && side < 4);
    if (!src || isDot) {
      image.remove();
      return;
    }
    const figure = root.ownerDocument.createElement('figure');
    figure.dataset.job = takePicture(src);
    if (alt) figure.dataset.alt = alt;
    const holder = image.closest('figure');
    const words = holder?.querySelector('figcaption');
    if (words) figure.append(words);
    (holder ?? image).replaceWith(figure);
  });
  finish(root);
  return root.innerHTML;
};
