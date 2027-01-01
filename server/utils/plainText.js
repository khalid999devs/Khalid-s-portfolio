'use strict';

// Text that a person typed into a plain field, in the form it is stored.

// Control characters, and marks that nobody sees or that turn the direction of
// a text around. The joiner inside an emoji of several people stays.
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;

// Some Bengali letters become two in this form, and a full text would no longer fit.
const composed = (value) => {
  const text = value.normalize('NFC');
  return text.length > value.length ? value : text;
};

const oneLine = (value) => composed(value).replace(/\s+/g, ' ').replace(HIDDEN, '').trim();

const manyLines = (value) =>
  composed(value)
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(HIDDEN, '')
    // From the first blank of a run only. From each of them, a long run takes seconds.
    .replace(/(?<![^\S\n])[^\S\n]+$/gm, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();

// Blanks, joiners and marks alone, and the letters that are drawn as nothing.
const VISIBLE = /[^\p{C}\p{Z}\p{M}\u115f\u1160\u2800\u3164\uffa0]/u;

const isBlank = (text) => !VISIBLE.test(text);

/** The first `max` characters, without half an emoji at the end. */
const cut = (text, max) => text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '');

module.exports = { oneLine, manyLines, isBlank, cut };
