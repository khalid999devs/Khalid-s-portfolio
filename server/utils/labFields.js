'use strict';

const { BadRequestError } = require('../errors');
const { isBlank, oneLine } = require('./plainText');
const { asLinks } = require('./projectFields');
const { cleanPostBody } = require('./postBody');
const slugify = require('./slugify');

// What a request may write to a thing in the coding lab, and in which form it is stored.

const LENGTHS = Object.freeze({ name: 60, line: 160, description: 320 });
const BODY_BYTES = 300 * 1024;

// A part of the site itself has no page of its own, so there is nothing to put on it.
const OWN_ONLY = Object.freeze(['slug', 'body', 'links']);

const textOf = (value, field) => {
  if (value !== null && typeof value !== 'string') throw new BadRequestError(`"${field}" must be a string.`);
  const text = oneLine(value ?? '');
  if ([...text].length > LENGTHS[field]) {
    throw new BadRequestError(`"${field}" must be at most ${LENGTHS[field]} characters.`);
  }
  return text;
};

const nameOf = (value) => {
  const name = textOf(value, 'name');
  if (isBlank(name)) throw new BadRequestError('It needs a name.');
  return name;
};

const bodyOf = async (value) => {
  if (value !== null && typeof value !== 'string') throw new BadRequestError('"body" must be a string.');
  if (Buffer.byteLength(value ?? '') > BODY_BYTES) throw new BadRequestError('The text is too long.');
  return (await cleanPostBody(value)).html;
};

// An empty address means: make it from the name again.
const slugOf = (value) => {
  if (value === null || value === '') return '';
  const slug = typeof value === 'string' ? slugify(value) : '';
  if (!slug) throw new BadRequestError('The address needs letters from a to z or numbers.');
  return slug;
};

const hiddenOf = (value) => {
  if (typeof value !== 'boolean') throw new BadRequestError('"hidden" must be true or false.');
  return value;
};

const READERS = {
  name: nameOf,
  line: (value) => textOf(value, 'line'),
  description: (value) => textOf(value, 'description'),
  body: bodyOf,
  links: (value) => asLinks(value ?? []),
  slug: slugOf,
  hidden: hiddenOf,
};

/** The known fields of a request, checked. Anything else is refused. */
const readLabFields = async (body, allowed = Object.keys(READERS)) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestError('Request body must be an object.');
  }
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    throw new BadRequestError(`These fields cannot be set on this route: ${unknown.join(', ')}.`);
  }
  const fields = {};
  for (const name of allowed) {
    if (body[name] !== undefined) fields[name] = await READERS[name](body[name]);
  }
  return fields;
};

module.exports = { LENGTHS, OWN_ONLY, readLabFields };
