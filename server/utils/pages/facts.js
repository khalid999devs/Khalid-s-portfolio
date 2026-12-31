'use strict';

const { createHash } = require('crypto');

// What a page and its share picture are made of. The build of the site uses this
// file too, so both sides give the same thing the same name.
// No packages: the build has none of the server's.

const sha = (value, length) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, length);

const PRINTED = {
  post: [
    'slug', 'title', 'summary', 'cover', 'coverAlt', 'coverSize', 'tags', 'publishedAt', 'seoTitle', 'seoDescription', 'body',
  ],
  project: [
    'title', 'value', 'subtitle', 'overview', 'role', 'siteLink', 'codeLink', 'designLink', 'links', 'date',
    'locationYear', 'techStack', 'bannerImg', 'thumbnailContents', 'sliderContents', 'videos',
  ],
};
const MEDIA = ['thumbnailContents', 'sliderContents', 'videos'];

const factOf = (row, field) => {
  const value = row[field] ?? null;
  if (value === '' || (Array.isArray(value) && value.length === 0)) return null;
  // The rest of a media item says how the file came here.
  return MEDIA.includes(field) && Array.isArray(value) ? value.map((item) => item?.url ?? null) : value;
};

/** Changes with everything a page shows. `kind` is post or project, `row` what the public API answers. */
const printOf = (kind, row) => sha(PRINTED[kind].map((field) => factOf(row, field)), 16);

const MOST_LINE = 110;

/** The first sentences of a summary, as far as they fit below a title. */
const opening = (text) => {
  let said = '';
  for (const sentence of String(text ?? '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?…]) /)) {
    const longer = said ? `${said} ${sentence}` : sentence;
    if (longer.length > MOST_LINE) break;
    said = longer;
  }
  return said;
};

const coverOf = (kind, row) => (kind === 'post' ? row.cover : row.thumbnailContents?.[0]?.url || row.bannerImg) || null;

/** What stands in the share picture. */
const shareOf = (kind, row) => ({
  title: row.title,
  line: kind === 'post' ? opening(row.summary) : row.subtitle || '',
  cover: coverOf(kind, row),
});

/** A new name whenever the picture would look different, so no chat shows an old one. `look` is the design. */
const shareName = (kind, row, look) => `${kind}-${row.id}-${sha([look, shareOf(kind, row)], 12)}.jpg`;

module.exports = { printOf, shareOf, shareName, coverOf };
