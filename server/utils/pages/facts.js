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
  lab: ['slug', 'builtin', 'name', 'line', 'description', 'body', 'picture', 'pictureSize', 'links'],
};
const MEDIA = ['thumbnailContents', 'sliderContents', 'videos'];

const factOf = (row, field) => {
  const value = row[field] ?? null;
  if (value === '' || (Array.isArray(value) && value.length === 0)) return null;
  // The rest of a media item says how the file came here.
  return MEDIA.includes(field) && Array.isArray(value) ? value.map((item) => item?.url ?? null) : value;
};

/** Changes with everything a page shows. `kind` is post, project or lab, `row` what the public API answers. */
const printOf = (kind, row) => sha(PRINTED[kind].map((field) => factOf(row, field)), 16);

const COVERS = {
  post: ({ cover }) => cover,
  project: ({ thumbnailContents, bannerImg }) => thumbnailContents?.[0]?.url || bannerImg,
  lab: ({ picture }) => picture,
};
const coverOf = (kind, row) => COVERS[kind](row) || null;

const LINES = {
  // The cover of a post says enough.
  post: ({ cover, summary }) => (cover ? '' : summary),
  project: ({ subtitle }) => subtitle,
  lab: ({ line }) => line,
};

/** What stands in the share picture. */
const shareOf = (kind, row) => ({
  title: kind === 'lab' ? row.name : row.title,
  line: LINES[kind](row) || '',
  cover: coverOf(kind, row),
});

/** A new name whenever the picture would look different, so no chat shows an old one. `look` is the design. */
const shareName = (kind, row, look) => `${kind}-${row.id}-${sha([look, shareOf(kind, row)], 12)}.jpg`;

module.exports = { printOf, shareOf, shareName, coverOf };
