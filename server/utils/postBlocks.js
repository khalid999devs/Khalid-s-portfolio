'use strict';

// What the blocks of a post may carry besides their words, each checked down to
// its last character. client/src/components/blog/body.js reads the same ones.

const CALLOUTS = Object.freeze(['note', 'tip', 'warning']);
const VIDEO_ID = /^[\w-]{11}$/;
const FILE_NAME_LENGTH = 80;
const LINES = /^[1-9]\d{0,3}(?:-[1-9]\d{0,3})?(?:,[1-9]\d{0,3}(?:-[1-9]\d{0,3})?){0,19}$/;

/** `value` as the only attribute `name`, or no attribute at all. */
const only = (name, value) => (value ? { [name]: value } : {});

const oneOf = (values, value) => (values.includes(value) ? value : '');

const fileName = (value) =>
  [...String(value ?? '').replace(/[\p{Cc}\s]+/gu, ' ').trim()].slice(0, FILE_NAME_LENGTH).join('');

/** '2, 4 - 6' is '2,4-6'. Anything that is not a list of lines is nothing. */
const lines = (value) => {
  const list = String(value ?? '').replace(/\s+/g, '');
  return LINES.test(list) ? list : '';
};

const video = (value) => (VIDEO_ID.test(value ?? '') ? value : '');

const blockTags = {
  p: (tagName, attribs) => ({ tagName, attribs: only('data-kind', oneOf(['button'], attribs['data-kind'])) }),
  ul: (tagName, attribs) => ({ tagName, attribs: only('data-kind', oneOf(['todo'], attribs['data-kind'])) }),
  li: (tagName, attribs) => ({ tagName, attribs: only('data-done', oneOf(['true', 'false'], attribs['data-done'])) }),
  pre: (tagName, attribs) => ({
    tagName,
    attribs: {
      ...only('data-file', fileName(attribs['data-file'])),
      ...only('data-lines', lines(attribs['data-lines'])),
    },
  }),
  figure: (tagName, attribs) => ({
    tagName,
    attribs: {
      ...only('data-video', video(attribs['data-video'])),
      ...only('data-size', oneOf(['wide'], attribs['data-size'])),
    },
  }),
  aside: (tagName, attribs) => {
    const kind = oneOf(CALLOUTS, attribs['data-kind']);
    return kind ? { tagName, attribs: { 'data-kind': kind } } : { tagName: 'p', attribs: {} };
  },
  section: (tagName, attribs) =>
    attribs['data-kind'] === 'pictures' ? { tagName, attribs: { 'data-kind': 'pictures' } } : { tagName: 'p', attribs: {} },
};

const BLOCK_ATTRIBUTES = {
  p: ['data-kind'],
  ul: ['data-kind'],
  li: ['data-done'],
  pre: ['data-file', 'data-lines'],
  figure: ['data-video', 'data-size'],
  aside: ['data-kind'],
  section: ['data-kind'],
};

module.exports = { blockTags, BLOCK_ATTRIBUTES };
