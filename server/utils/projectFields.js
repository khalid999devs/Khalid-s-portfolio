'use strict';

const { BadRequestError } = require('../errors');
const { oneLine, manyLines, isBlank } = require('./plainText');

/**
 * Explicit write allowlists for the project routes.
 *
 * Both mutation handlers used to do `projects.update({ ...req.body })`, so an
 * authenticated caller could write *any* column: `id`, `value`, `displayOrder`,
 * `createdAt`, and -- most damagingly -- the media path columns, which the
 * delete paths later hand to the filesystem.
 *
 * The lists below are exactly the fields the admin panel sends. Everything else
 * is rejected rather than silently dropped, so a genuine client bug surfaces
 * instead of appearing to succeed.
 */

// Sent by ProjectTitles (title/subtitle/overview/role/category/date/
// locationYear) and LinksAndTechs (siteLink/designLink/codeLink/links/techStack).
const EDITABLE_INFO_FIELDS = Object.freeze([
  'title',
  'subtitle',
  'overview',
  'role',
  'category',
  'date',
  'locationYear',
  'siteLink',
  'designLink',
  'codeLink',
  'links',
  'techStack',
  'hidden',
]);

// The content route additionally receives uploaded files, whose paths are
// derived server-side and never taken from the body.
const EDITABLE_CONTENT_FIELDS = Object.freeze([
  'siteLink',
  'designLink',
  'codeLink',
  'links',
  'techStack',
]);

/**
 * Never writable over HTTP, for the record and for the tests:
 *   id, value       -- `value` is the public URL slug; recomputing it on a title
 *                      change would break every existing link to the project.
 *   displayOrder    -- owned by the dedicated reorder route.
 *   bannerImg, videos, thumbnailContents, sliderContents
 *                   -- media columns, written only from actual uploads.
 *   createdAt, updatedAt
 */

const JSON_ARRAY_FIELDS = Object.freeze(['role', 'techStack']);

// What the columns hold: VARCHAR counts characters, TEXT counts bytes.
const MOST_CHARACTERS = 255;
const MOST_BYTES = 65_535;
const TEXT_FIELDS = Object.freeze([...JSON_ARRAY_FIELDS, 'overview']);

const NEVER_BLANK = Object.freeze(['title', 'subtitle']);
const NEVER_NULL = Object.freeze(['overview', 'date', 'locationYear']);

const assertFits = (value, field) => {
  if (TEXT_FIELDS.includes(field)) {
    if (Buffer.byteLength(value) > MOST_BYTES) {
      throw new BadRequestError(`"${field}" is too long, at most ${MOST_BYTES} bytes fit.`);
    }
  } else if ([...value].length > MOST_CHARACTERS) {
    throw new BadRequestError(`"${field}" must be at most ${MOST_CHARACTERS} characters.`);
  }
};

const asStringArray = (value, field) => {
  const array = typeof value === 'string' ? safeParse(value, field) : value;

  if (!Array.isArray(array)) {
    throw new BadRequestError(`"${field}" must be an array.`);
  }

  return array.map((entry) => {
    if (typeof entry !== 'string') {
      throw new BadRequestError(`"${field}" must contain only strings.`);
    }
    const trimmed = oneLine(entry);
    // Empty entries are what left two production rows with role `[""]`, which
    // is invalid against this route's own rules.
    if (trimmed === '') {
      throw new BadRequestError(`"${field}" must not contain empty values.`);
    }
    return trimmed;
  });
};

const safeParse = (value, field) => {
  try {
    return JSON.parse(value);
  } catch {
    throw new BadRequestError(`"${field}" is not valid JSON.`);
  }
};

const MOST_LINKS = 8;
const MOST_URL = 500;
const MOST_LABEL = 40;
const BARE = /^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+(:\d+)?([/?#]\S*)?$/u;

// client/src/utils/typed.js cleans the same way while the owner types.
const asUrl = (value) => {
  const text = typeof value === 'string' ? value.trim() : '';
  const url = BARE.test(text) ? `https://${text}` : text;
  const parsed = !/\s/.test(url) && /^https:\/\//i.test(url) && URL.canParse(url) ? new URL(url) : null;
  if (!parsed || parsed.username || parsed.password) {
    throw new BadRequestError(`"${text.slice(0, 80)}" is not a link. It has to start with https://`);
  }
  if (url.length > MOST_URL) throw new BadRequestError(`A link must be at most ${MOST_URL} characters.`);
  return url;
};

const asLinks = (value) => {
  const list = typeof value === 'string' ? safeParse(value, 'links') : value;
  if (!Array.isArray(list)) throw new BadRequestError('"links" must be a list.');
  if (list.length > MOST_LINKS) throw new BadRequestError(`A project can have at most ${MOST_LINKS} more links.`);

  const links = list.map((link) => {
    const { url, label, ...rest } = link && typeof link === 'object' ? link : {};
    if (Object.keys(rest).length > 0) throw new BadRequestError('A link holds a "url" and a "label" only.');
    if (label != null && typeof label !== 'string') throw new BadRequestError('The name of a link must be text.');
    const name = label?.trim() || '';
    if ([...name].length > MOST_LABEL) {
      throw new BadRequestError(`The name of a link must be at most ${MOST_LABEL} characters.`);
    }
    return { url: asUrl(url), ...(name && { label: name }) };
  });
  if (new Set(links.map(({ url }) => url)).size < links.length) {
    throw new BadRequestError('The same link is there twice.');
  }
  return links;
};

/**
 * Picks the allowed fields from a request body and normalizes them for storage.
 * Array fields come back JSON-encoded, matching the TEXT columns.
 */
const pickProjectFields = (body, allowed) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestError('Request body must be an object.');
  }

  const rejected = Object.keys(body).filter((key) => !allowed.includes(key));
  if (rejected.length > 0) {
    throw new BadRequestError(
      `These fields cannot be set on this route: ${rejected.join(', ')}.`
    );
  }

  const result = {};
  for (const field of allowed) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;

    const value = body[field];

    if (JSON_ARRAY_FIELDS.includes(field)) {
      result[field] = JSON.stringify(asStringArray(value, field));
      assertFits(result[field], field);
      continue;
    }

    if (field === 'hidden') {
      if (typeof value !== 'boolean') throw new BadRequestError('"hidden" must be true or false.');
      result.hidden = value;
      continue;
    }

    if (field === 'links') {
      const links = asLinks(value ?? []);
      result.links = links.length > 0 ? JSON.stringify(links) : null;
      continue;
    }

    // The remaining fields are plain strings. null clears an optional link.
    if (value === null || value === undefined) {
      if (NEVER_BLANK.includes(field) || NEVER_NULL.includes(field)) {
        throw new BadRequestError(`"${field}" must not be empty.`);
      }
      result[field] = null;
      continue;
    }
    if (typeof value !== 'string') {
      throw new BadRequestError(`"${field}" must be a string.`);
    }
    const text = field === 'overview' ? manyLines(value) : oneLine(value);
    if (NEVER_BLANK.includes(field) && isBlank(text)) {
      throw new BadRequestError(`"${field}" must not be empty.`);
    }
    assertFits(text, field);
    result[field] = text;
  }

  return result;
};

module.exports = {
  EDITABLE_INFO_FIELDS,
  EDITABLE_CONTENT_FIELDS,
  JSON_ARRAY_FIELDS,
  pickProjectFields,
};
