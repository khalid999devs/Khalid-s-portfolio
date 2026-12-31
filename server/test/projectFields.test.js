'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  EDITABLE_INFO_FIELDS,
  EDITABLE_CONTENT_FIELDS,
  pickProjectFields,
} = require('../utils/projectFields');

const rejects = (body, allowed = EDITABLE_INFO_FIELDS) =>
  assert.throws(() => pickProjectFields(body, allowed), { statusCode: 400 });

/**
 * The media columns are the ones that matter most: their values are handed to
 * the filesystem by the delete routes, so being able to write them is what
 * turned mass assignment into arbitrary file deletion.
 */
test('media columns cannot be written through either route', () => {
  for (const field of ['bannerImg', 'videos', 'thumbnailContents', 'sliderContents']) {
    rejects({ [field]: '../../../../etc/passwd' });
    rejects({ [field]: '[]' }, EDITABLE_CONTENT_FIELDS);
  }
});

test('identity, ordering and timestamp columns cannot be written', () => {
  for (const field of ['id', 'value', 'displayOrder', 'createdAt', 'updatedAt']) {
    rejects({ [field]: 'x' });
  }
});

test('unknown fields are rejected rather than silently dropped', () => {
  rejects({ notAColumn: 'x' });
  // A rejection names the offending field so a client bug is diagnosable.
  assert.throws(() => pickProjectFields({ nope: 1 }, EDITABLE_INFO_FIELDS), /nope/);
});

test('array fields must be arrays of non-empty strings', () => {
  rejects({ role: '' });
  rejects({ role: [''] });
  rejects({ role: ['  '] });
  rejects({ role: [1] });
  rejects({ role: [null] });
  rejects({ role: {} });
  rejects({ techStack: 'React' });
});

test('array fields are stored JSON-encoded and trimmed', () => {
  const result = pickProjectFields(
    { role: [' Developer ', 'Designer'] },
    EDITABLE_INFO_FIELDS
  );
  assert.equal(result.role, JSON.stringify(['Developer', 'Designer']));
});

test('a JSON-encoded array is accepted, since multipart sends strings', () => {
  const result = pickProjectFields(
    { techStack: '["React","Node"]' },
    EDITABLE_INFO_FIELDS
  );
  assert.equal(result.techStack, JSON.stringify(['React', 'Node']));
});

test('optional links accept null to clear them', () => {
  const result = pickProjectFields({ siteLink: null }, EDITABLE_INFO_FIELDS);
  assert.equal(result.siteLink, null);
});

test('scalar fields must be strings', () => {
  rejects({ title: 42 });
  rejects({ title: { toString: () => 'x' } });
  rejects({ subtitle: ['a'] });
});

test('absent fields are omitted entirely rather than written as undefined', () => {
  const result = pickProjectFields({ title: 'Only this' }, EDITABLE_INFO_FIELDS);
  assert.deepEqual(Object.keys(result), ['title']);
});

test('the body itself must be an object', () => {
  for (const body of [null, undefined, 'x', 42, ['title']]) {
    assert.throws(() => pickProjectFields(body, EDITABLE_INFO_FIELDS), {
      statusCode: 400,
    });
  }
});

test('the content route is narrower than the info route', () => {
  // Sending title to the content route is a client mistake worth surfacing.
  rejects({ title: 'x' }, EDITABLE_CONTENT_FIELDS);
  assert.ok(EDITABLE_CONTENT_FIELDS.every((f) => EDITABLE_INFO_FIELDS.includes(f)));
});

const linksOf = (links, allowed = EDITABLE_INFO_FIELDS) => pickProjectFields({ links }, allowed).links;

test('more links are cleaned and stored in their order', () => {
  for (const allowed of [EDITABLE_INFO_FIELDS, EDITABLE_CONTENT_FIELDS]) {
    assert.deepEqual(
      JSON.parse(
        linksOf(
          [
            { url: ' youtube.com/watch?v=1 ', label: ' The demo ' },
            { url: 'https://www.facebook.com/page', label: '' },
            { url: 'HTTPS://Example.com/A', label: null },
          ],
          allowed
        )
      ),
      [
        { url: 'https://youtube.com/watch?v=1', label: 'The demo' },
        { url: 'https://www.facebook.com/page' },
        { url: 'HTTPS://Example.com/A' },
      ]
    );
  }
  assert.equal(linksOf('[{"url":"https://a.com"}]'), '[{"url":"https://a.com"}]');
  assert.equal(linksOf([]), null);
  assert.equal(linksOf(null), null);
});

test('more links hold at most eight https addresses, each once, and nothing else', () => {
  const some = (count) => Array.from({ length: count }, (_, i) => ({ url: `https://a.com/${i}` }));
  assert.equal(JSON.parse(linksOf(some(8))).length, 8);

  for (const links of [
    some(9),
    'https://a.com',
    { url: 'https://a.com' },
    ['https://a.com'],
    [null],
    [{}],
    [{ url: '' }],
    [{ url: 7 }],
    [{ url: 'http://a.com' }],
    [{ url: 'javascript:alert(1)' }],
    [{ url: 'mailto:a@b.com' }],
    [{ url: '//a.com' }],
    [{ url: 'https://' }],
    [{ url: 'https://youtube.com@evil.com' }],
    [{ url: 'coming soon' }],
    [{ url: 'https://a.com/two words' }],
    [{ url: `https://a.com/${'x'.repeat(500)}` }],
    [{ url: 'https://a.com', label: 'x'.repeat(41) }],
    [{ url: 'https://a.com', label: 7 }],
    [{ url: 'https://a.com', icon: 'x' }],
    [{ url: 'https://a.com' }, { url: 'a.com' }],
  ]) {
    rejects({ links });
  }
});

test('one-line fields stay on one line, without characters nobody can see', () => {
  const odd = pickProjectFields(
    { title: ' A\r\ntitle\u0000 \u202eback\u200b ', overview: 'One\r\ntwo\u0000', role: ['Dev\nops'] },
    EDITABLE_INFO_FIELDS
  );
  assert.deepEqual(odd, { title: 'A title back', overview: 'One\ntwo', role: '["Dev ops"]' });
  rejects({ title: '\u200b\u2060' });
  rejects({ role: ['\u200b'] });
  // Bengali, and an emoji of several people, are kept whole.
  const names = 'প্রকল্প 👩‍👩‍👧';
  assert.equal(pickProjectFields({ title: names }, EDITABLE_INFO_FIELDS).title, names.normalize('NFC'));
});
