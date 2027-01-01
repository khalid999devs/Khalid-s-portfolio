// The part of each answer the public pages use. The build embeds this and the
// app puts later answers in the same shape, so equal data compares as equal.
// The build and the tests load this file in plain Node.
import { REACHES_ME, webLink } from '../utils/present.js';

const pick = (row, fields) =>
  Object.fromEntries(
    fields.filter((field) => row?.[field] != null).map((field) => [field, row[field]])
  );

const MEDIA = ['id', 'url', 'width', 'height'];
// A slide on which an e-mail address can be read. A new upload gets a new name,
// so verification/upwork.mjs reads every picture of the copy.
const SHOWS_CONTACT = /f2e2c42b03924ab7de70ccb99c5e9b88|ae9b9d5639c16759279eb2b04e47ae8c/;
// One broken row must not take the others with it.
const withUrl = (items) => (Array.isArray(items) ? items.filter((item) => item?.url) : []);
const media = (items, upwork) =>
  withUrl(items)
    .filter(({ url }) => !(upwork && SHOWS_CONTACT.test(url)))
    .map((item) => pick(item, MEDIA));

const CARD = [
  'id', 'title', 'value', 'category', 'subtitle', 'role', 'siteLink', 'codeLink',
  'date', 'bannerImg', 'bannerImgSize', 'displayOrder',
];
const FULL = [...CARD, 'designLink', 'links', 'overview', 'locationYear', 'techStack'];

const LISTS = ['role', 'techStack'];

const LINKS = ['siteLink', 'designLink', 'codeLink', 'link'];
// Ways to reach me inside a text.
const CONTACT = new RegExp(
  [
    /(?<![\w.+-])[\w.+-]+@[\w-]+\.[a-z][\w.]*\w/,
    /(?:https?:\/\/)?(?<![\w-])(?:[\w-]+\.)*khalidahammed\.com[^\s<"')]*/,
    /(?:https?:\/\/)?(?<![\w-])(?:[\w-]+\.)*(?:(?:linkedin|facebook|instagram|twitter|x)\.com|t\.me|wa\.me)\/[^\s<"')]+/,
    /(?:\+?880[\s-]?|(?:\+?88[\s-]?)?0)1[3-9](?:[\s-]?\d){8}\b/,
  ].map(({ source }) => source).join('|'),
  'gi'
);
const NOT_TEXT = ['id', 'value', 'bannerImg', 'slug', 'builtin', 'picture', ...LINKS];

// The Upwork build does not even hold an address that leads past Upwork.
const withoutPersonal = (row) =>
  Object.fromEntries(
    Object.entries(row)
      .filter(([field, value]) => !LINKS.includes(field) || webLink(value, REACHES_ME))
      .map(([field, value]) => [field, NOT_TEXT.includes(field) ? value : withoutContacts(value)])
  );
export const withoutContacts = (value) => {
  if (typeof value === 'string') return value.replace(CONTACT, '');
  return Array.isArray(value) ? value.map(withoutContacts) : value;
};

const moreLinks = (links, upwork) => {
  if (!upwork) return withUrl(links);
  return withUrl(links)
    .filter(({ url }) => webLink(url, REACHES_ME))
    .map((link) => (link.label ? { ...link, label: withoutContacts(link.label).trim() } : link));
};

const shaped = (row, fields, upwork) => {
  const known = pick(row, fields);
  LISTS.filter((field) => field in known).forEach((field) => {
    known[field] = [known[field]].flat().filter(Boolean);
  });
  return upwork ? withoutPersonal(known) : known;
};

/** An answer in this shape. One without a result counts as one that never came. */
export const inShape = (shape) => (answer) => {
  if (!answer?.succeed) return answer;
  if (!answer.result) throw new Error('The answer has no result');
  return { ...answer, result: shape(answer.result) };
};

export const asCard = (row, { upwork = false } = {}) => ({
  ...shaped(row, CARD, upwork),
  thumbnailContents: media(row?.thumbnailContents, upwork),
});

export const asProject = (row, { upwork = false } = {}) => ({
  ...shaped(row, FULL, upwork),
  ...(row?.links ? { links: moreLinks(row.links, upwork) } : {}),
  thumbnailContents: media(row?.thumbnailContents, upwork),
  sliderContents: media(row?.sliderContents, upwork),
  videos: media(row?.videos, upwork),
});

// The resume holds an address and a phone number.
export const asSettings = (row, { upwork = false } = {}) =>
  pick(row, upwork ? ['technologies'] : ['technologies', 'resume', 'resumeOriginalName']);

const ENTRY = ['title', 'subtitle', 'period', 'link'];
const entries = (rows, upwork) =>
  Array.isArray(rows) ? rows.map((row) => shaped(row, ENTRY, upwork)) : [];

export const asAbout = (row, { upwork = false } = {}) => ({
  experience: entries(row?.experience, upwork),
  education: entries(row?.education, upwork),
  achievement: entries(row?.achievement, upwork),
});

const PART = ['slug', 'builtin', 'name', 'line', 'description', 'picture', 'pictureSize'];
const THING = [...PART, 'previousSlugs', 'body', 'createdAt', 'updatedAt'];

/** The things in the coding lab. What the owner added links to the personal site, so the Upwork copy has only the parts of the site. */
export const asThings = (rows, { upwork = false } = {}) => {
  const usable = (Array.isArray(rows) ? rows : []).filter((row) => row?.slug && row.name);
  if (upwork) return usable.filter(({ builtin }) => builtin).map((row) => withoutPersonal(pick(row, PART)));
  return usable.map((row) => ({ ...pick(row, THING), ...(row.builtin ? {} : { links: withUrl(row.links) }) }));
};

/** Keeps the object in use when the answer says the same, so nothing renders again. */
export const newer = (was, now) =>
  JSON.stringify(was) === JSON.stringify(now) ? was : now;
