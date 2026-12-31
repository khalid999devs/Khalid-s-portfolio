'use strict';

// Leaves room for a number behind it in the 160 of the column.
const SLUG_LENGTH = 100;

/** A title as an address. client/src/components/Admin/Blog/slug.js does the same while the owner types. */
const slugify = (text) => {
  const slug = String(text ?? '')
    .normalize('NFKD')
    .replace(/[\p{M}'’]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= SLUG_LENGTH) return slug;
  return slug.slice(0, SLUG_LENGTH + 1).replace(/-[^-]*$/, '').slice(0, SLUG_LENGTH);
};

module.exports = slugify;
