'use strict';

const { oneLine, manyLines, isBlank } = require('./plainText');

// What a visitor may send. client/src/components/Letter/answers.js asks for the
// same things, and this is the side that decides.

const LIMITS = { name: 80, email: 254, company: 120, role: 120, message: 4000 };

const KINDS = ['role', 'project', 'other'];
const TERMS = ['full-time', 'part-time', 'contract'];
const BUILDING = ['app', 'web', 'ai', 'unsure'];

const OF_KIND = {
  role: ['company', 'role', 'terms'],
  project: ['building'],
  other: [],
};

// Nobody fills a whole letter in this time.
const QUICKEST_MS = 2500;

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:".]+(\.[^\s@<>()[\]\\,;:".]+)+$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Raised with the field it belongs to, so the page can say it in the right place. */
class FieldError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}

/**
 * The row for a request body, or a FieldError. `held` says that it looks like
 * the work of a machine.
 */
const readMessage = (body) => {
  const wrong = (field, message) => {
    throw new FieldError(field, message);
  };
  if (!body || typeof body !== 'object' || Array.isArray(body)) wrong(null, 'The message is empty.');

  const { kind, key, took, middleName = '', ...rest } = body;
  if (!KINDS.includes(kind)) wrong('kind', 'Kind must be role, project or other.');
  if (typeof key !== 'string' || !UUID.test(key)) wrong(null, 'The message has no valid key.');
  if (!Number.isFinite(took) || took < 0) wrong(null, 'The message has no valid time.');
  if (typeof middleName !== 'string') wrong(null, 'A field has the wrong form.');

  const known = ['name', 'email', 'message', ...OF_KIND[kind]];
  const unknown = Object.keys(rest).find((name) => !known.includes(name));
  if (unknown !== undefined) wrong(null, 'The message has a field that does not belong to it.');

  const text = (field, tidy = oneLine) => {
    const value = rest[field] ?? '';
    if (typeof value !== 'string') wrong(field, `The ${field} must be text.`);
    const clean = tidy(value);
    if (clean.length > LIMITS[field]) {
      wrong(field, `The ${field} is longer than ${LIMITS[field]} characters.`);
    }
    return clean;
  };
  const choice = (field, allowed) => {
    const value = rest[field] ?? '';
    if (value === '') return null;
    if (!allowed.includes(value)) wrong(field, `That ${field} is not one of the choices.`);
    return value;
  };
  const choices = (field, allowed) => {
    const value = rest[field] ?? [];
    if (!Array.isArray(value) || value.some((one) => !allowed.includes(one))) {
      wrong(field, `That ${field} is not one of the choices.`);
    }
    return allowed.filter((one) => value.includes(one)).join(',') || null;
  };

  const row = { sendKey: key.toLowerCase(), kind, name: text('name'), email: text('email'), message: text('message', manyLines) };
  if (isBlank(row.name)) wrong('name', 'A name is required.');
  if (isBlank(row.message)) wrong('message', 'A message is required.');
  if (!row.email) wrong('email', 'An email address is required.');
  if (!EMAIL.test(row.email)) wrong('email', 'That email address is not valid.');

  if (kind === 'role') {
    row.company = text('company') || null;
    row.role = text('role') || null;
    row.terms = choice('terms', TERMS);
  }
  if (kind === 'project') {
    row.building = choices('building', BUILDING);
  }
  return { row, held: middleName.trim() !== '' || took < QUICKEST_MS };
};

module.exports = { readMessage, FieldError, LIMITS, QUICKEST_MS };
