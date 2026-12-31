// The links of a project in the order they are shown, each with a name and the
// key of its icon. The panel names them the same way while they are typed.
import { webLink } from './present.js';

// rank: a site or a store first, then the code, then videos, then the rest.
const PLACES = [
  { kind: 'appstore', host: /^(apps|itunes)\.apple\.com$/, short: 'App Store', name: 'Get it on the App Store', rank: 0 },
  { kind: 'play', host: /^play\.google\.com$/, short: 'Google Play', name: 'Get it on Google Play', rank: 0 },
  { kind: 'chrome', host: /^chromewebstore\.google\.com$/, short: 'Chrome Web Store', name: 'Add it to Chrome', rank: 0 },
  { kind: 'chrome', host: /^chrome\.google\.com$/, path: /^\/webstore/, short: 'Chrome Web Store', name: 'Add it to Chrome', rank: 0 },
  { kind: 'npm', host: /(^|\.)npmjs\.com$/, short: 'npm', name: 'See it on npm', rank: 0 },
  { kind: 'github', host: /(^|\.)github\.com$/, short: 'GitHub', name: 'See the code', rank: 1 },
  { kind: 'youtube', host: /(^|\.)(youtube\.com|youtu\.be)$/, short: 'YouTube', name: 'Watch on YouTube', rank: 2 },
  { kind: 'figma', host: /(^|\.)figma\.com$/, short: 'Figma', name: 'See the design', rank: 3 },
  { kind: 'facebook', host: /(^|\.)(facebook\.com|fb\.com|fb\.watch)$/, short: 'Facebook', name: 'Facebook page', rank: 3 },
  { kind: 'linkedin', host: /(^|\.)(linkedin\.com|lnkd\.in)$/, short: 'LinkedIn', name: 'See it on LinkedIn', rank: 3 },
  { kind: 'instagram', host: /(^|\.)instagram\.com$/, short: 'Instagram', name: 'See it on Instagram', rank: 3 },
  { kind: 'x', host: /^(www\.|mobile\.)?(x|twitter)\.com$/, short: 'X', name: 'See it on X', rank: 3 },
];
// What the three fixed fields mean when their address says nothing itself.
const SITE = { kind: 'site', short: 'Live site', name: 'Open it live', rank: 0 };
const CODE = { kind: 'code', short: 'Code', name: 'See the code', rank: 1 };
const DESIGN = { kind: 'design', short: 'Design', name: 'See the design', rank: 3 };

/** What an address leads to: { kind, short, name, rank }. Any other site goes by its host. */
export const placeOf = (url, otherwise) => {
  const { hostname, pathname } = new URL(url);
  const known = PLACES.find(({ host, path }) => host.test(hostname) && (!path || path.test(pathname)));
  if (known || otherwise) return known || otherwise;
  const host = hostname.replace(/^www\./, '');
  return { kind: 'web', short: host, name: host, rank: 3 };
};

/**
 * The links of a project as [{ url, kind, name, short }]. `name` stands on a
 * button, `short` beside an icon. `allow` gives the address back, or null for
 * one that must not be shown. Every address and every name is there once.
 */
export const projectLinks = (project, allow = webLink) => {
  const wanted = [
    [project?.siteLink, SITE],
    [project?.codeLink, CODE],
    [project?.designLink, DESIGN],
    ...(Array.isArray(project?.links) ? project.links : []).map((link) => [link?.url, undefined, link?.label]),
  ];

  const links = [];
  wanted.forEach(([value, otherwise, label]) => {
    const url = allow(value);
    if (!url || links.some((link) => link.url === url)) return;
    const { kind, short, name, rank } = placeOf(url, otherwise);
    links.push({ url, kind, name: label || name, short: label || short, rank });
  });

  const said = {};
  const once = (text) => {
    said[text] = (said[text] || 0) + 1;
    return said[text] > 1 ? `${text} ${said[text]}` : text;
  };
  return links
    .sort((a, b) => a.rank - b.rank)
    .map(({ url, kind, name, short }) => {
      const first = once(name);
      return { url, kind, name: first, short: short === name ? first : once(short) };
    });
};
