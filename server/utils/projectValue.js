'use strict';

// A name client/scripts/catalogue.mjs gives a page to. Keep the two in step.
const SAFE = /^[\p{L}\p{N}][^\p{C}\p{Z}/\\?#%@<>"|*:;^`[\]{}]*$/u;
const MOST = 200;

const cut = (text) =>
  text.slice(0, MOST).replace(/[\uD800-\uDBFF]$/, '').replace(/-+$/, '');

/**
 * The name of a new project in its address, made from the title. A title that
 * gives a safe one keeps it as written; anything else loses what an address
 * cannot hold. Never called for a project that exists: its links would break.
 */
const projectValue = (title) => {
  const value = title
    .split(' ')
    .map((word) => word.toLowerCase())
    .join('-');
  if (value.length <= MOST && SAFE.test(value)) return value;

  const cleaned = value
    .replace(/[^\p{L}\p{M}\p{N}.'’&+,!-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[^\p{L}\p{N}]+/u, '');
  return cut(cleaned) || 'project';
};

module.exports = projectValue;
