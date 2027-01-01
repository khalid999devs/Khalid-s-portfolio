// How values from the admin panel are written on the public pages.
// No imports: the tests load this file in plain Node.

const NAMES = [
  'TypeScript', 'JavaScript', 'Python', 'Java', 'Swift', 'Kotlin', 'Dart', 'Flutter', 'React', 'React Native',
  'Next.js', 'Node.js', 'Express', 'Three.js', 'Chart.js', 'Tailwind CSS', 'Bootstrap', 'Django', 'Flask',
  'Sequelize', 'Prisma', 'Turborepo', 'Docker', 'MySQL', 'MongoDB', 'PostgreSQL', 'Sanity', 'Git', 'Vite',
  'Arduino', 'HiveMQ Cloud', 'Astro', 'Cloudflare', 'Riverpod', 'CameraX', 'SQLite FTS5', 'ML Kit OCR',
  'Apple Vision', 'shadcn/ui', 'Expo', 'SwiftUI', 'Socket.IO', 'Firebase', 'Supabase', 'Redis', 'Figma',
  'MediaPipe', 'HealthKit', 'WidgetKit', 'tRPC', 'Redux', 'Stripe', 'WebSockets', 'Logisim', 'FastAPI',
  'Hugging Face', 'LangChain', 'Llama 2', 'OpenAI API', 'scikit-learn', 'Google Cloud Run', 'Live Activities',
  'Material UI', 'Sanity CMS', 'chess.js', 'bcrypt', 'ESP32-CAM', 'C/C++', 'ws', 'Zod', 'GSAP', 'HTML', 'CSS',
];
const OTHER_SPELLINGS = {
  reactjs: 'React', nextjs: 'Next.js', nodejs: 'Node.js', expressjs: 'Express', threejs: 'Three.js',
  chartjs: 'Chart.js', mui: 'Material UI', shadcn: 'shadcn/ui', postgresql: 'PostgreSQL', turborepo: 'Turborepo',
};
const plain = (name) => name.toLowerCase().replace(/[^a-z0-9+#]/g, '');
const SPELLED = { ...Object.fromEntries(NAMES.map((name) => [plain(name), name])), ...OTHER_SPELLINGS };

// 'DIGITAL LOGIC' becomes 'Digital logic', but 'REST API' and 'ESP32' stay.
const SHORT = /^[^a-z]{1,3}$|^(REST|MQTT|MVVM)$|\d/;
const calm = (text) => {
  if (!text) return '';
  if (/[a-z]/.test(text) || text.split(/\s+/).every((word) => SHORT.test(word))) return text;
  return text
    .split(' ')
    .map((word, i) => {
      if (SHORT.test(word)) return word;
      const low = word.toLowerCase();
      return i ? low : low.charAt(0).toUpperCase() + low.slice(1);
    })
    .join(' ');
};

/** Large type shows a straight apostrophe, so it gets the curved one. */
export const curved = (text) => String(text ?? '').replaceAll("'", '’');

/** 'REACT JS' and 'React Js' are both React. An unknown name keeps its spelling, but does not shout. */
export const toolName = (name) => {
  const text = String(name ?? '').trim();
  const key = plain(text);
  return Object.hasOwn(SPELLED, key) ? SPELLED[key] : calm(text);
};

/** The technologies as [group, names], every name once. A group without names is left out. */
export const toolGroups = (technologies) =>
  Object.entries(technologies || {})
    .filter(([, names]) => Array.isArray(names))
    .map(([group, names]) => [group, [...new Set(names.map(toolName).filter(Boolean))]])
    .filter(([, names]) => names.length);

const KINDS = {
  'Mobile App': 'apps', WebApp: 'web', Website: 'web',
  Game: 'other', 'IoT & Robotics': 'other', 'Core Computing': 'other',
};
export const KIND_NAMES = { apps: 'Apps', web: 'Web', other: 'Other' };

/** The filter a category belongs to. */
export const kindOf = (category) => (Object.hasOwn(KINDS, category) ? KINDS[category] : 'other');

/** What `?kind=` asks for, '' for everything. Older links hold a category. */
export const askedKind = (text) => {
  if (Object.hasOwn(KIND_NAMES, text)) return text;
  return Object.hasOwn(KINDS, text) ? KINDS[text] : '';
};

const MONTHS = {
  Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', Jun: 'June', Jul: 'July',
  Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December',
};

/** 'Jul 2025 — Jun 2026' becomes 'July 2025 to June 2026'. */
export const period = (text) =>
  String(text ?? '')
    .trim()
    .replace(/\s*[—–]\s*|\s+-\s+|(?<=\d)-(?=\d)/g, ' to ')
    .replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b\.?/g, (short) => MONTHS[short.slice(0, 3)]);

/** 'Remote · 2026' and 'Remote © 2026' become 'Remote, 2026'. */
export const place = (text) =>
  period(String(text ?? '').replace(/\s*[·©|]\s*/g, ', '));

/** Whether a place stands there too, or only a year. */
export const placed = ({ locationYear, date }) => /\p{L}/u.test(locationYear || date || '');

export const yearOf = (text) => {
  const years = String(text ?? '').match(/\b20\d\d\b/g);
  return years ? years[years.length - 1] : '';
};

// Places where a client could reach me outside Upwork, and pages that show my
// address or a link to my site. Asked about the host with what follows it.
export const REACHES_ME = new RegExp(
  [
    /^([\w-]+\.)*(khalidahammed|devgenit|linkedin|facebook|fb|messenger|instagram|threads|youtube|twitter|x|whatsapp|telegram|discord|calendly)\.com\//,
    /^([\w-]+\.)*(youtu\.be|fb\.watch|lnkd\.in|wa\.me|t\.me|m\.me|telegram\.me|discord\.gg|threads\.net)\//,
    /^(www\.)?github\.com\/khalid999devs(\/(khalid-s-portfolio|golden-dot-property-ltd-real-estate)\b.*|\/?(\?.*)?)$/,
    /^(www\.)?goldendotbd\.com\//,
    /^play\.google\.com\/store\/apps\/details\?(.*&)?id=app\.piccove\b/,
    /^(www\.)?figma\.com\/(design|file|proto)\/(6vj7AuSx5mTlBdbnVBwX7V|hWLVs3KYPOENTLdj5OCYaP)\b/,
  ].map(({ source }) => source).join('|'),
  'i'
);

/** Only web addresses, and only those `refuse` lets through. */
export const webLink = (value, refuse) => {
  try {
    const url = new URL(String(value ?? '').trim());
    if (!/^https?:$/.test(url.protocol) || refuse?.test(url.hostname.replace(/\.$/, '') + url.pathname + url.search)) return null;
    return url.href;
  } catch {
    return null;
  }
};

const sentences = (text) => text.match(/\S[\s\S]*?(?:[.!?]+["'’”)]*(?=\s|$)|$)/g) || [];

// One long paragraph is hard to read, so it breaks between sentences.
const LONG = 420;
const GOOD = 280;
const broken = (paragraph) => {
  if (paragraph.length <= LONG) return [paragraph];
  const parts = [''];
  sentences(paragraph).forEach((sentence) => {
    const last = parts.length - 1;
    if (parts[last].length >= GOOD) parts.push(sentence);
    else parts[last] = `${parts[last]} ${sentence}`.trim();
  });
  const end = parts[parts.length - 1];
  if (parts.length > 1 && end.length < 90) {
    parts.pop();
    parts[parts.length - 1] += ` ${end}`;
  }
  return parts;
};

/** The first sentence is said loudly, the rest follows in paragraphs. */
export const storyOf = (overview) => {
  const paragraphs = String(overview ?? '')
    .split(/\n\s*\n|\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (!paragraphs.length) return { opening: '', rest: [] };
  const [opening] = sentences(paragraphs[0]);
  const after = paragraphs[0].slice(opening.length).trim();
  return { opening, rest: [after, ...paragraphs.slice(1)].filter(Boolean).flatMap(broken) };
};

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™', times: '×', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…' };
export const decoded = (text) =>
  text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi, (whole, ten, hex, name) => {
    if (name) return Object.hasOwn(ENTITIES, name) ? ENTITIES[name] : whole;
    const code = ten ? Number(ten) : parseInt(hex, 16);
    return code && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
const SILENT = /<(script|style|iframe|object|template)\b[\s\S]*?(?:<\/\1\s*>|$)|<!--[\s\S]*?-->/gi;
const TAG = /<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi;

/** Only the words of a rich text, for a description. */
export const withoutTags = (html) => decoded(String(html ?? '').replace(SILENT, ' ').replace(TAG, ' '));

const isRich = (text) => /<\/?(p|ul|ol|li|strong|em|b|i|br|h[1-4]|a|div|span)\b[^>]*>/i.test(text);

/**
 * Rich text as a tree of { tag, href, children } and strings. It only reads the
 * text. Which tags reach the page is decided by whoever draws the tree. `more`
 * takes a tag and its attributes as text and gives what else the node keeps.
 */
export const treeOf = (html, more) => {
  const root = { tag: 'root', children: [] };
  const open = [root];
  const text = String(html).replace(SILENT, '');
  let last = 0;
  const say = (part) => part && open[open.length - 1].children.push(decoded(part));

  for (const match of text.matchAll(TAG)) {
    say(text.slice(last, match.index));
    last = match.index + match[0].length;
    const [, end, name, rest] = match;
    const tag = name.toLowerCase();
    if (end) {
      const at = open.map((node) => node.tag).lastIndexOf(tag);
      if (at > 0) open.length = at;
      continue;
    }
    const href = tag === 'a' ? /href\s*=\s*["']([^"']*)["']/i.exec(rest)?.[1] : undefined;
    const node = { tag, href: href && decoded(href), children: [], ...more?.(tag, rest) };
    open[open.length - 1].children.push(node);
    if (tag !== 'br' && tag !== 'img' && tag !== 'hr') open.push(node);
  }
  say(text.slice(last));
  return root.children;
};

// Some overviews carry a longer heading.
const HEADINGS = { 'What I decided and what I said no to': 'What I chose and why' };
const headingOf = (text) => HEADINGS[text.trim()] || text.trim();

export const HARD_PART = 'The hard part';
export const MEASURED = 'What I measured';
// Parts whose first sentence is said loudly.
const LOUD = ['', HARD_PART];

export const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
const hasWords = (node) => textOf(node).trim();
const HEADING = /^h[1-6]$/;

/**
 * An overview as parts, each { title, opening, rest } with nodes of `treeOf` in
 * `rest`. A heading starts a new part. The first part and the hard part open with
 * their first sentence.
 */
export const partsOf = (overview) => {
  const text = String(overview ?? '').trim();
  if (!text) return [];
  if (!isRich(text)) {
    const { opening, rest } = storyOf(text);
    return [{ title: '', opening, rest: rest.map((line) => ({ tag: 'p', children: [line] })) }];
  }
  const parts = [{ title: '', opening: '', rest: [] }];
  // An empty line of the editor is no paragraph.
  treeOf(text).filter(hasWords).forEach((node) => {
    const last = parts[parts.length - 1];
    if (HEADING.test(node.tag)) parts.push({ title: headingOf(textOf(node)), opening: '', rest: [] });
    else if (typeof node !== 'string') last.rest.push(node);
    else last.rest.push({ tag: 'p', children: [node.trim()] });
  });
  parts.filter(({ title }) => LOUD.includes(title)).forEach((part) => {
    const words = part.rest[0];
    if (words?.tag !== 'p' || !words.children.every((child) => typeof child === 'string')) return;
    const { opening, rest } = storyOf(words.children.join(''));
    part.opening = opening;
    part.rest = [...rest.map((line) => ({ tag: 'p', children: [line] })), ...part.rest.slice(1)];
  });
  return parts.filter((part) => part.title || part.opening || part.rest.length);
};
