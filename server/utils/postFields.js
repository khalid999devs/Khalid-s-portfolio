'use strict';

const { BadRequestError } = require('../errors');
const { cleanPostBody } = require('./postBody');
const { slugify } = require('./postSlug');
const { oneLine } = require('./plainText');

// What a request may write to a post, and in which form it is stored.

const LENGTHS = Object.freeze({ title: 200, summary: 320, coverAlt: 320, seoTitle: 200, seoDescription: 320 });
const BODY_BYTES = 900 * 1024;
const TAGS = 6;
const TAG_LENGTH = 32;
const STATUSES = Object.freeze(['draft', 'published', 'trash']);

const textOf = (value, field) => {
  if (value === null) return '';
  if (typeof value !== 'string') throw new BadRequestError(`"${field}" must be a string.`);

  // One line each, whatever was pasted.
  const text = oneLine(value);
  if (text.length > LENGTHS[field]) {
    throw new BadRequestError(`"${field}" must be at most ${LENGTHS[field]} characters.`);
  }
  return text;
};

const tagsOf = (value) => {
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string')) {
    throw new BadRequestError('"tags" must be a list of strings.');
  }

  const tags = [];
  for (const entry of value) {
    const tag = oneLine(entry);
    if (tag.length > TAG_LENGTH) {
      throw new BadRequestError(`A tag must be at most ${TAG_LENGTH} characters.`);
    }
    if (tag && !tags.some((known) => known.toLowerCase() === tag.toLowerCase())) tags.push(tag);
  }
  if (tags.length > TAGS) throw new BadRequestError(`A post can have at most ${TAGS} tags.`);
  return tags;
};

const dateOf = (value) => {
  if (value === null || value === '') return null;
  const date = typeof value === 'string' ? new Date(value) : new Date(NaN);
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2000 || date.getUTCFullYear() > 2100) {
    throw new BadRequestError('"publishedAt" is not a valid date.');
  }
  // The column holds whole seconds.
  date.setUTCMilliseconds(0);
  return date;
};

const statusOf = (value) => {
  if (!STATUSES.includes(value)) {
    throw new BadRequestError(`"status" must be one of: ${STATUSES.join(', ')}.`);
  }
  return value;
};

// An empty address means: make it from the title again.
const slugOf = (value) => {
  if (value === null || value === '') return '';
  const slug = typeof value === 'string' ? slugify(value) : '';
  if (!slug) throw new BadRequestError('The address needs letters from a to z or numbers.');
  return slug;
};

const bodyOf = async (value) => {
  if (value !== null && typeof value !== 'string') throw new BadRequestError('"body" must be a string.');
  if (Buffer.byteLength(value ?? '') > BODY_BYTES) {
    throw new BadRequestError('The text is too long for one post.');
  }
  const { html, minutes } = await cleanPostBody(value);
  return { body: html, readingMinutes: minutes };
};

const READERS = {
  title: (value) => ({ title: textOf(value, 'title') }),
  summary: (value) => ({ summary: textOf(value, 'summary') }),
  coverAlt: (value) => ({ coverAlt: textOf(value, 'coverAlt') }),
  seoTitle: (value) => ({ seoTitle: textOf(value, 'seoTitle') }),
  seoDescription: (value) => ({ seoDescription: textOf(value, 'seoDescription') }),
  tags: (value) => ({ tags: tagsOf(value) }),
  status: (value) => ({ status: statusOf(value) }),
  publishedAt: (value) => ({ publishedAt: dateOf(value) }),
  slug: (value) => ({ slug: slugOf(value) }),
  body: bodyOf,
};

/** The known fields of a request, checked. Anything else is refused. */
const readPostFields = async (body) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestError('Request body must be an object.');
  }
  const unknown = Object.keys(body).filter((key) => !Object.hasOwn(READERS, key));
  if (unknown.length > 0) {
    throw new BadRequestError(`These fields cannot be set on this route: ${unknown.join(', ')}.`);
  }

  const fields = {};
  for (const [name, read] of Object.entries(READERS)) {
    if (body[name] !== undefined) Object.assign(fields, await read(body[name]));
  }
  return fields;
};

module.exports = { LENGTHS, TAGS, TAG_LENGTH, readPostFields };
