// What a code block can say it is. components/blog/highlight.js colours them.
export const LANGUAGES = [
  ['', 'Plain text'],
  ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'],
  ['jsx', 'React (JSX)'],
  ['tsx', 'React (TSX)'],
  ['swift', 'Swift'],
  ['kotlin', 'Kotlin'],
  ['java', 'Java'],
  ['python', 'Python'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['json', 'JSON'],
  ['bash', 'Shell'],
  ['sql', 'SQL'],
  ['php', 'PHP'],
  ['go', 'Go'],
  ['rust', 'Rust'],
  ['cpp', 'C++'],
  ['csharp', 'C#'],
  ['dart', 'Dart'],
  ['ruby', 'Ruby'],
  ['yaml', 'YAML'],
  ['markdown', 'Markdown'],
  ['diff', 'Diff'],
];

const SHORT = {
  js: 'javascript', ts: 'typescript', javascriptreact: 'jsx', typescriptreact: 'tsx', py: 'python', kt: 'kotlin', sh: 'bash', shell: 'bash',
  shellscript: 'bash', zsh: 'bash', yml: 'yaml', md: 'markdown', cs: 'csharp', 'c#': 'csharp', c: 'cpp', 'c++': 'cpp', rb: 'ruby', rs: 'rust',
  xml: 'html', scss: 'css', jsonc: 'json', plaintext: '', text: '', txt: '',
};

/** The name used here for a language: 'ts' is 'typescript'. */
export const languageKey = (name) => {
  const key = String(name ?? '').toLowerCase();
  return SHORT[key] ?? key;
};

export const languageLabel = (key) => LANGUAGES.find(([known]) => known === key)?.[1] ?? key ?? '';
