// What the letter asks and what goes to the server. server/utils/messageFields.js
// checks the same things again. No imports, the tests read it in plain Node.

export const LIMITS = { name: 80, email: 254, company: 120, role: 120, message: 4000 };

// Each choice as it is stored, inside a sentence and on its button.
export const DOORS = [
  ['role', 'hire you', 'Hire me'],
  ['project', 'start a project', 'Start a project'],
  ['other', 'say hi', 'Say hi'],
];
export const TERMS = [
  ['full-time', 'full-time', 'Full-time'],
  ['part-time', 'part-time', 'Part-time'],
  ['contract', 'on contract', 'Contract'],
];
export const BUILDING = [
  ['app', 'a mobile app', 'iOS or Android app'],
  ['web', 'a website', 'Website or web app'],
  ['ai', 'something with AI', 'AI features'],
  ['unsure', 'something', 'Not sure yet'],
];

/** Somebody who is not sure yet has picked nothing else, and the other way round. */
export const settled = (picked) =>
  picked.at(-1) === 'unsure' ? ['unsure'] : picked.filter((id) => id !== 'unsure');

/** The label of the message and an example of an answer, short enough for one line. */
export const ASKS = {
  role: ['Tell me about the job', 'We need someone to own our iOS app'],
  project: ['Tell me about the project', 'I need an app that reads receipts'],
  other: ['Your message', 'I read your post and have a question'],
};

export const EMPTY = {
  name: '',
  email: '',
  company: '',
  role: '',
  message: '',
  terms: '',
  building: [],
  middleName: '',
};

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:".]+(\.[^\s@<>()[\]\\,;:".]+)+$/;

export const isEmail = (value) => EMAIL.test(value.trim());

// The same as isBlank in server/utils/plainText.js.
const VISIBLE = /[^\p{C}\p{Z}\p{M}\u115f\u1160\u2800\u3164\uffa0]/u;
const isBlank = (text) => !VISIBLE.test(text);

/** How long the letter was open. A clock that was set back says less than nothing. */
export const tookSince = (since, now = Date.now(), open = Math.round(performance.now())) =>
  now >= since ? now - since : open;

/** What is wrong, by field, in the order of the page. Empty when it can go. */
export const wrongIn = ({ name, message, email }) => {
  const wrong = {};
  if (isBlank(name)) wrong.name = 'What should I call you?';
  if (!email.trim()) wrong.email = "I can't write back without your email.";
  else if (!isEmail(email)) wrong.email = "I don't think this address works. Can you look at it again?";
  if (isBlank(message)) wrong.message = 'Write a few words here so I know what it is about.';
  return wrong;
};

const SLIPS = {
  'gmail.com': ['gmial.com', 'gmai.com', 'gmal.com', 'gmail.co', 'gmail.con', 'gmail.cm', 'gmaill.com', 'gnail.com', 'gamil.com'],
  'hotmail.com': ['hotmial.com', 'hotmai.com', 'hotmail.co', 'hotmail.con', 'homail.com'],
  'outlook.com': ['outlok.com', 'outloo.com', 'outlook.co', 'outlook.con'],
  'yahoo.com': ['yaho.com', 'yahooo.com', 'yahoo.co', 'yahoo.con'],
  'icloud.com': ['iclod.com', 'icloud.co', 'icloud.con', 'icoud.com'],
};

/** The address somebody most likely wanted to write, or ''. */
export const meantBy = (email) => {
  const [name, host = ''] = email.trim().split('@');
  const right = Object.keys(SLIPS).find((known) => SLIPS[known].includes(host.toLowerCase()));
  return name && right ? `${name}@${right}` : '';
};

/** The body of the request without its key and time. Only the answers of this door. */
export const answersOf = (kind, draft) => {
  const { name, email, message, company, role, terms, building, middleName } = draft;
  const all = {
    kind,
    name: name.trim(),
    email: email.trim(),
    message: message.trim(),
    ...(kind === 'role' && { company: company.trim(), role: role.trim(), terms }),
    ...(kind === 'project' && { building }),
    middleName,
  };
  return Object.fromEntries(Object.entries(all).filter(([, value]) => value.length));
};

const wordOf = (choices, value) => choices.find(([id]) => id === value)?.[1];

const listed = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]);

// Words of a job title that are small inside a sentence. Names like React keep their size.
const SMALL = new Set(
  'mobile senior junior lead staff principal founding head chief technical tech software frontend front-end backend back-end full-stack fullstack web app product data game cloud platform engineer engineers developer developers designer manager architect intern freelancer consultant contractor programmer engineering development team'.split(' ')
);

/** "Mobile engineer" becomes "a mobile engineer". */
export const jobOf = (role) => {
  const words = role.trim().replace(/[\s.,;]+$/, '').split(/\s+/);
  const text = words.map((word) => (SMALL.has(word.toLowerCase()) ? word.toLowerCase() : word)).join(' ');
  const [first] = words;
  if (!/^[a-z]/i.test(first) || /^(an?|the|your|our|my|some|one|two|three|four|five)$/i.test(first)) return text;
  const spelled = /^[A-Z]{2,4}$/.test(first);
  const an = spelled ? /^[AEFHILMNORSX]/.test(first) : /^(?!uni|use|eu|one)[aeiou]/i.test(first);
  return `${an ? 'an' : 'a'} ${text}`;
};

/** What the message needs before it can go, in the order of the page. */
export const NEEDED = ['name', 'email', 'message'];
const MISSING = { name: 'your name', email: 'your email', message: 'a few words from you' };

export const stillNeeded = (draft) => {
  const wrong = wrongIn(draft);
  const missing = NEEDED.filter((name) => wrong[name]).map((name) => MISSING[name]);
  return missing.length ? `I still need ${listed(missing)}.` : "That's all I need.";
};

// Strings, and the places of answers. `gap` is how many squares keep the place.
// What is optional leaves with the words around it, unless it has an `instead`.
const SENTENCES = {
  role: [
    { name: 'name', gap: 8 },
    { name: 'company', gap: 6, before: ' from ', optional: true },
    ' wants to hire me',
    { name: 'role', gap: 10, before: ' as ', optional: true },
    { name: 'terms', gap: 7, before: ', ', optional: true },
    '.',
  ],
  project: [
    { name: 'name', gap: 8 },
    ' wants me to build ',
    { name: 'building', gap: 10, optional: true, instead: 'something' },
    '.',
  ],
  other: [{ name: 'name', gap: 8 }, ' says hi.'],
};

/** The message as a sentence, in pieces. `at` is the field somebody is in. */
export const sentenceOf = (kind, draft, at) => {
  const ready = !Object.keys(wrongIn(draft)).length;
  const words = {
    name: draft.name.trim(),
    company: draft.company.trim(),
    role: draft.role.trim() && jobOf(draft.role),
    terms: wordOf(TERMS, draft.terms),
    building: listed(BUILDING.filter(([id]) => draft.building.includes(id)).map(([, inside]) => inside)),
  };
  return SENTENCES[kind].flatMap((piece) => {
    if (typeof piece === 'string') return [piece];
    const said = words[piece.name] || '';
    if (said || !ready || !piece.optional || at === piece.name) return [{ ...piece, words: said }];
    return piece.instead ? [piece.instead] : [];
  });
};

/** The letter as text, for a mail program or the clipboard. */
export const textOf = (kind, draft) => {
  const answers = answersOf(kind, draft);
  const lines = [`Hi Khalid, I want to ${wordOf(DOORS, kind)}.`];
  lines.push(answers.company ? `I'm ${answers.name} from ${answers.company}.` : `I'm ${answers.name}.`);
  if (answers.role) lines.push(`We need ${jobOf(answers.role)}.`);
  if (answers.terms) lines.push(`The work is ${answers.terms}.`);
  if (answers.building?.includes('unsure')) lines.push("I'm not sure yet what I need.");
  else if (answers.building) lines.push(`I'm thinking of ${listed(answers.building.map((id) => wordOf(BUILDING, id)))}.`);
  // A pasted text can be cut in the middle of an emoji. No address can hold half of one.
  return `${lines.join(' ')}\n\n${answers.message}\n\nYou can write back to ${answers.email}.`.replace(/\p{Cs}/gu, '');
};

export const SUBJECTS = { role: 'A role for you', project: 'A project for you', other: 'Hello Khalid' };

/** The name for the thank you. Long or strange ones stay out of a headline. */
export const firstName = (name) => {
  const [first = ''] = name.trim().split(/\s+/);
  return first.length <= 14 && /^[\p{L}\p{M}'’.-]+$/u.test(first) ? first : '';
};

const KEPT = 'letter';

/** The draft of this tab. `since` is when the page was first open. */
export const keptDraft = () => {
  try {
    const { kind, draft, since } = JSON.parse(sessionStorage.getItem(KEPT));
    const clean = Object.fromEntries(
      Object.entries(EMPTY).map(([field, empty]) => [
        field,
        Array.isArray(empty) === Array.isArray(draft[field]) && typeof draft[field] === typeof empty ? draft[field] : empty,
      ])
    );
    return { kind, draft: clean, since: Number(since) || 0 };
  } catch {
    return null;
  }
};

export const keepDraft = (kept) => {
  try {
    if (kept) sessionStorage.setItem(KEPT, JSON.stringify(kept));
    else sessionStorage.removeItem(KEPT);
  } catch {
    // Without storage the draft lives as long as the page.
  }
};
