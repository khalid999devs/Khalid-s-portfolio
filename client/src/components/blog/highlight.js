// Light colours for code: five kinds of words are enough to find one's way.
// No imports: the tests load this file in plain Node.

const NAMES = {
  js: 'JavaScript', javascript: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript',
  tsx: 'TypeScript', json: 'JSON', py: 'Python', python: 'Python', sh: 'Shell', bash: 'Shell', shell: 'Shell',
  zsh: 'Shell', css: 'CSS', html: 'HTML', xml: 'XML', sql: 'SQL', swift: 'Swift', kotlin: 'Kotlin', kt: 'Kotlin',
  java: 'Java', dart: 'Dart', go: 'Go', rust: 'Rust', rs: 'Rust', c: 'C', cpp: 'C++', csharp: 'C#', php: 'PHP',
  ruby: 'Ruby', rb: 'Ruby', yaml: 'YAML', yml: 'YAML', diff: 'Diff', markdown: 'Markdown', md: 'Markdown',
};
const PLAIN = new Set(['', 'text', 'txt', 'plaintext', 'plain', 'markdown', 'md']);
const HASH = new Set(['py', 'python', 'sh', 'bash', 'shell', 'zsh', 'yaml', 'yml', 'ruby', 'rb']);
const MARKUP = new Set(['html', 'xml']);

/** 'ts' is 'TypeScript'. Nothing for plain text. */
export const languageName = (language) => {
  const key = String(language ?? '').toLowerCase();
  return PLAIN.has(key) ? '' : NAMES[key] || key;
};

const KEYWORDS = new Set(
  (
    'as async await break case catch class const continue default def defer del do elif else enum except export extends ' +
    'false final finally fn for from fun func function get guard if impl implements import in init instanceof interface ' +
    'is lambda let match mut new nil None not null object of or and override package pass private protected public raise ' +
    'return self set static struct super suspend switch this throw throws trait True False true try type typeof undefined ' +
    'use val var void when where while with yield ' +
    'SELECT FROM WHERE INSERT INTO UPDATE DELETE JOIN LEFT RIGHT INNER ON AND OR NOT NULL CREATE TABLE ALTER ADD ORDER BY GROUP LIMIT VALUES SET'
  ).split(' ')
);

const STRING = String.raw`"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|` + '`(?:\\\\.|[^`\\\\])*`?';
const NUMBER = String.raw`\b(?:0x[\da-fA-F]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?)\b`;
const WORD = String.raw`[A-Za-z_$][\w$]*`;

const grammar = (comment) => new RegExp(`(${comment})|(${STRING})|(${NUMBER})|(${WORD})`, 'g');
const SLASHES = grammar(String.raw`\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`);
const HASHES = grammar(String.raw`#[^\n]*`);
const DASHES = grammar(String.raw`--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`);
const TAGS = /(<!--[\s\S]*?(?:-->|$))|("[^"\n]*")|(?!)()|(?<=<\/?)([A-Za-z][\w-]*)/g;

const linesOf = (code) =>
  code.split(/(?<=\n)/).map((text) => ({
    text,
    kind: /^\+/.test(text) ? 'added' : /^-/.test(text) ? 'removed' : '',
  }));

/** Code as [{ text, kind }]. The texts together are the code. */
export const tokensOf = (code, language) => {
  const key = String(language ?? '').toLowerCase();
  if (PLAIN.has(key)) return [{ text: code, kind: '' }];
  if (key === 'diff') return linesOf(code);
  const markup = MARKUP.has(key);
  const rules = markup ? TAGS : HASH.has(key) ? HASHES : key === 'sql' ? DASHES : SLASHES;
  const tokens = [];
  const say = (text, kind = '') => {
    if (!text) return;
    if (tokens.length && tokens.at(-1).kind === kind) tokens.at(-1).text += text;
    else tokens.push({ text, kind });
  };
  let last = 0;
  for (const match of code.matchAll(rules)) {
    const [whole, comment, string, number, word] = match;
    say(code.slice(last, match.index));
    last = match.index + whole.length;
    if (comment) say(whole, 'comment');
    else if (string) say(whole, 'string');
    else if (number) say(whole, 'number');
    else if (word && (markup || KEYWORDS.has(word))) say(whole, 'keyword');
    else if (code[last] === '(') say(whole, 'name');
    else say(whole);
  }
  say(code.slice(last));
  return tokens;
};
