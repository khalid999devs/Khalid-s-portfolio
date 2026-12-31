// The part of each answer the public pages use. The build embeds this and the
// app puts later answers in the same shape, so equal data compares as equal.
// The build and the tests load this file in plain Node.
import { REACHES_ME, webLink } from '../utils/present.js';

const pick = (row, fields) =>
  Object.fromEntries(
    fields.filter((field) => row?.[field] != null).map((field) => [field, row[field]])
  );

const MEDIA = ['id', 'url', 'width', 'height'];
// A slide on which an e-mail address can be read.
const SHOWS_CONTACT = /f2e2c42b03924ab7de70ccb99c5e9b88/;
const media = (items, upwork) =>
  Array.isArray(items)
    ? items.filter(({ url }) => !(upwork && SHOWS_CONTACT.test(url))).map((item) => pick(item, MEDIA))
    : [];

const CARD = [
  'id', 'title', 'value', 'category', 'subtitle', 'role', 'siteLink', 'codeLink',
  'date', 'bannerImg', 'bannerImgSize', 'displayOrder',
];
const FULL = [...CARD, 'designLink', 'links', 'overview', 'locationYear', 'techStack'];

const LINKS = ['siteLink', 'designLink', 'codeLink'];
const PERSONAL = /^https?:\/\/([^/]+\.)?khalidahammed\.com(?=[/?#:]|$)/i;

// An e-mail address, the main site or a phone number inside a text.
const CONTACT = /[\w.+-]+@[\w-]+\.[a-z][\w.]*\w|(?:https?:\/\/)?(?:www\.)?\bkhalidahammed\.com[^\s<"')]*|(?:\+?88)?01[3-9](?:[\s-]?\d){8}\b/gi;
const NOT_TEXT = ['id', 'value', 'bannerImg', 'link', ...LINKS];

// The Upwork build must not lead to the main site or past Upwork.
const withoutPersonal = (row) =>
  Object.fromEntries(
    Object.entries(row)
      .filter(([field, value]) => !(LINKS.includes(field) && PERSONAL.test(String(value).trim())))
      .map(([field, value]) => [field, NOT_TEXT.includes(field) ? value : withoutContacts(value)])
  );
const withoutContacts = (value) => {
  if (typeof value === 'string') return value.replace(CONTACT, '');
  return Array.isArray(value) ? value.map(withoutContacts) : value;
};

// The Upwork build does not even hold an address that leads past Upwork.
const moreLinks = (links, upwork) => {
  if (!upwork) return links;
  return links
    .filter(({ url }) => webLink(url, REACHES_ME))
    .map((link) => (link.label ? { ...link, label: withoutContacts(link.label).trim() } : link));
};

const shaped = (row, fields, upwork) => {
  const project = pick(row, fields);
  return upwork ? withoutPersonal(project) : project;
};

export const asCard = (row, { upwork = false } = {}) => ({
  ...shaped(row, CARD, upwork),
  thumbnailContents: media(row?.thumbnailContents, upwork),
});

export const asProject = (row, { upwork = false } = {}) => ({
  ...shaped(row, FULL, upwork),
  ...(row?.links?.length ? { links: moreLinks(row.links, upwork) } : {}),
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

/** Keeps the object in use when the answer says the same, so nothing renders again. */
export const newer = (was, now) =>
  JSON.stringify(was) === JSON.stringify(now) ? was : now;
