import { languageKey } from './languages.js';

// Markdown that was pasted as plain text, as HTML for the editor. The common
// part of the language: headings, lists, quotes, code, links and emphasis.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (text) => text.replace(/[&<>"]/g, (character) => ESCAPES[character]);

const HEADING = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([\w+#.-]*).*$/;
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}>\s?(.*)$/;
const ITEM = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/;
const TODO = /^\[([ xX])\]\s+/;
const COLUMNS = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
// The boxes of GitHub.
const ALERT = /^\[!(note|tip|important|warning|caution)\]\s*$/i;
const ALERTS = { important: 'note', caution: 'warning' };

const startsTable = (lines, at) => lines[at].includes('|') && (lines[at + 1] ?? '').includes('-') && lines[at + 1].includes('|') && COLUMNS.test(lines[at + 1]);

const cellsOf = (line) =>
  line
    .trim()
    .replace(/^\||(?<!\\)\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((words) => words.replace(/\\\|/g, '|').trim());

/** Whether plain text means to be Markdown. One sign alone can be chance. */
export const looksLikeMarkdown = (text) => {
  const lines = String(text ?? '').split(/\r?\n/);
  if (lines.some((line) => FENCE.test(line) || /^ {0,3}#{1,6}\s+\S/.test(line))) return true;

  if (lines.some((line, index) => index > 0 && startsTable(lines, index - 1))) return true;
  const items = lines.filter((line) => ITEM.test(line) || QUOTE.test(line)).length;
  const marks = /\[[^\]\n]+\]\((?:https?:|mailto:)[^)\s]+\)|\*\*[^*\n]+\*\*|`[^`\n]+`/.test(text);
  return items > 1 || marks;
};

const inline = (text) => {
  // Code first and out of reach, so nothing inside it is read as emphasis.
  const codes = [];
  const held = text.replace(/(`+)(.+?)\1(?!`)/g, (match, ticks, code) => {
    codes.push(`<code>${escape(code.trim())}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });

  return escape(held)
    .replace(/\\([\\`*_{}[\]()#+.!~>-])/g, (match, character) => `&#${character.charCodeAt(0)};`)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\(\s*((?:https?:|mailto:)[^)\s]+)(?:\s+&quot;.*?&quot;)?\s*\)/g, '<a href="$2">$1</a>')
    .replace(/&lt;((?:https?:|mailto:)[^\s&]+)&gt;/g, '<a href="$1">$1</a>')
    .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '<strong>$2</strong>')
    .replace(/(?<![\w*])\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?![\w*])/g, '<em>$1</em>')
    .replace(/(?<![\w_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\w_])/g, '<em>$1</em>')
    .replace(/~~(?=\S)(.+?)(?<=\S)~~/g, '<s>$1</s>')
    .split('\u0000')
    .map((part, index) => (index % 2 ? codes[Number(part)] : part))
    .join('');
};

const depthOf = (space) => space.replace(/\t/g, '    ').length;

const list = (lines, start) => {
  const [, space, sign] = ITEM.exec(lines[start]);
  const depth = depthOf(space);
  const tag = /\d/.test(sign) ? 'ol' : 'ul';
  const items = [];
  let at = start;

  while (at < lines.length) {
    const item = ITEM.exec(lines[at]);
    if (item && depthOf(item[1]) > depth + 1 && items.length) {
      const [html, next] = list(lines, at);
      items.at(-1).inner.push(html);
      at = next;
    } else if (item) {
      if (depthOf(item[1]) < depth || /\d/.test(item[2]) !== (tag === 'ol')) break;
      items.push({ words: item[3].replace(TODO, ''), done: TODO.exec(item[3])?.[1], inner: [] });
      at += 1;
    } else if (lines[at].trim() === '') {
      // An empty line between two items belongs to the list.
      const next = ITEM.exec(lines[at + 1] ?? '');
      if (!next || depthOf(next[1]) < depth) break;
      at += 1;
    } else if (/^\s+\S/.test(lines[at]) && items.length) {
      items.at(-1).words += ` ${lines[at].trim()}`;
      at += 1;
    } else break;
  }

  const todo = tag === 'ul' && items.every(({ done }) => done);
  const html = items
    .map(({ words, done, inner }) => `<li${todo ? ` data-done="${done !== ' '}"` : ''}><p>${inline(words)}</p>${inner.join('')}</li>`)
    .join('');
  return [`<${tag}${todo ? ' data-kind="todo"' : ''}>${html}</${tag}>`, at];
};

export const markdownToHtml = (text) => {
  const lines = String(text ?? '').split(/\r?\n/);
  // A title on top is the title of the post. Below it the parts start at h2.
  const titles = lines.filter((line) => /^ {0,3}#\s/.test(line)).length;
  const out = [];
  let words = [];
  let at = 0;

  const endWords = () => {
    if (words.length) out.push(`<p>${inline(words.join('\n')).replace(/(?: {2,}|\\)\n/g, '<br>').replace(/\n/g, ' ')}</p>`);
    words = [];
  };

  while (at < lines.length) {
    const line = lines[at];
    const fence = FENCE.exec(line);
    const heading = HEADING.exec(line);

    if (fence) {
      endWords();
      const code = [];
      at += 1;
      while (at < lines.length && !lines[at].trim().startsWith(fence[1])) {
        code.push(lines[at]);
        at += 1;
      }
      const name = languageKey(fence[2]);
      const language = name ? ` class="language-${escape(name)}"` : '';
      out.push(`<pre><code${language}>${escape(code.join('\n'))}</code></pre>`);
      at += 1;
    } else if (heading) {
      endWords();
      const level = Math.min(3, Math.max(2, heading[1].length + (titles > 1 ? 1 : 0)));
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      at += 1;
    } else if (RULE.test(line)) {
      endWords();
      out.push('<hr>');
      at += 1;
    } else if (QUOTE.test(line)) {
      endWords();
      const quoted = [];
      while (at < lines.length && QUOTE.test(lines[at])) {
        quoted.push(QUOTE.exec(lines[at])[1]);
        at += 1;
      }
      const alert = ALERT.exec(quoted[0])?.[1].toLowerCase();
      out.push(
        alert
          ? `<aside data-kind="${ALERTS[alert] ?? alert}">${markdownToHtml(quoted.slice(1).join('\n'))}</aside>`
          : `<blockquote>${markdownToHtml(quoted.join('\n'))}</blockquote>`
      );
    } else if (startsTable(lines, at)) {
      endWords();
      const rows = [cellsOf(line)];
      at += 2;
      while (at < lines.length && lines[at].includes('|')) {
        rows.push(cellsOf(lines[at]));
        at += 1;
      }
      const cells = (row, tag) => rows[0].map((_, column) => `<${tag}>${inline(row[column] ?? '')}</${tag}>`).join('');
      out.push(`<table>${rows.map((row, index) => `<tr>${cells(row, index ? 'td' : 'th')}</tr>`).join('')}</table>`);
    } else if (ITEM.test(line)) {
      endWords();
      const [html, next] = list(lines, at);
      out.push(html);
      at = next;
    } else {
      if (line.trim() === '') endWords();
      else words.push(line.trimStart());
      at += 1;
    }
  }
  endWords();
  return out.join('');
};
