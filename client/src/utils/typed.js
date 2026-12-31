// What somebody typed in the admin panel, before it is used.
import { webLink } from './present.js';

/** `names` with the typed one behind them, unless it is blank or already there. */
export const withName = (names, typed) => {
  const list = names || [];
  const name = typed.trim();
  return !name || list.includes(name) ? list : [...list, name];
};

/** server/controllers/projects.js asks the same. */
export const confirmsDelete = (typed, title) =>
  Boolean(typed?.trim()) && typed.trim() === title?.trim();

const BARE = /^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+(:\d+)?([/?#]\S*)?$/u;

/** The link to store: as typed, with https:// when only that is missing, '' for none, null for no link. */
export const typedLink = (typed) => {
  const text = String(typed ?? '').trim();
  if (!text) return '';
  const link = BARE.test(text) ? `https://${text}` : text;
  return webLink(link) ? link : null;
};

export const MOST_LINKS = 8;

/** The same for one of the more links, which are https only. */
export const secureLink = (typed) => {
  const link = typedLink(typed);
  return !link || /^https:\/\/[^\s@/]+([/?#]\S*)?$/i.test(link) ? link : null;
};

/** The more links to store, without empty rows. `wrong` holds the rows that are no link or stand there twice. */
export const typedLinks = (rows) => {
  const wrong = [];
  const links = [];
  (rows || []).forEach(({ url, label }, i) => {
    const name = String(label ?? '').trim();
    const link = secureLink(url);
    if (link === '' && !name) return;
    if (!link || links.some((other) => other.url === link)) wrong.push(i);
    else links.push({ url: link, ...(name && { label: name }) });
  });
  return { links, wrong };
};

/** What to say under a link field, '' when the site shows the link as it is. */
export const linkHint = (typed) => {
  const text = String(typed ?? '').trim();
  if (!text || webLink(text)) return '';
  const link = typedLink(text);
  return link ? `Will be saved as ${link}` : 'Not a web address. It has to start with https://';
};
