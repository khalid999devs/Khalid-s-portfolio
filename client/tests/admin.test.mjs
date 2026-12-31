import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { isSafeSlug } from '../scripts/catalogue.mjs';
import { aboutLists } from '../src/utils/aboutEntries.js';
import { edited, hasEdits, settled } from '../src/utils/edits.js';
import { toolGroups, toolName } from '../src/utils/present.js';
import { confirmsDelete, linkHint, typedLink, typedLinks, withName } from '../src/utils/typed.js';

const projectValue = createRequire(import.meta.url)('../../server/utils/projectValue.js');

test('a blank technology breaks nothing and is not drawn', () => {
  ['', '  ', null, undefined, '-', '।'].forEach((name) => assert.equal(typeof toolName(name), 'string'));
  assert.equal(toolName('DIGITAL LOGIC'), 'Digital logic');
  assert.equal(toolName('DIGITAL  LOGIC'), 'Digital  logic');
  assert.deepEqual(
    toolGroups({ Languages: ['', 'REACT JS', null, 'React'], Empty: [' '], None: [], Odd: 'text' }),
    [['Languages', ['React']]]
  );
  [undefined, null, [null], {}].forEach((technologies) => assert.deepEqual(toolGroups(technologies), []));
});

test('the add box takes a name without its outer spaces, once, and no blank one', () => {
  assert.deepEqual(withName(['React'], '  Node.js '), ['React', 'Node.js']);
  assert.deepEqual(withName(undefined, 'React'), ['React']);
  for (const typed of ['', '   ', 'React']) assert.deepEqual(withName(['React'], typed), ['React']);
});

test('only the full title confirms a delete', () => {
  assert.ok(confirmsDelete('My app', 'My app'));
  assert.ok(confirmsDelete('My app', ' My app '));
  [['', ''], [' ', ' '], [null, null], [undefined, undefined], ['', 'My app'], [null, 'My app'], ['my app', 'My app']].forEach(
    ([typed, title]) => assert.equal(confirmsDelete(typed, title), false)
  );
});

test('a link typed without https:// gets it, and nothing else becomes a link', () => {
  assert.equal(typedLink(' example.com/a?b=1 '), 'https://example.com/a?b=1');
  assert.equal(typedLink('www.example.co.uk'), 'https://www.example.co.uk');
  assert.equal(typedLink('example.com:8080/x'), 'https://example.com:8080/x');
  assert.equal(typedLink('http://example.com'), 'http://example.com');
  assert.equal(typedLink('HTTPS://Example.com/Path'), 'HTTPS://Example.com/Path');
  ['', '  ', null, undefined].forEach((text) => assert.equal(typedLink(text), ''));
  ['javascript:alert(1)', 'javascript:alert(1)//a.com', 'data:text/html,x', 'mailto:a@b.com', 'a@b.com', 'coming soon', 'soon', '//example.com', 'https://'].forEach(
    (text) => assert.equal(typedLink(text), null, text)
  );
  assert.equal(linkHint('https://example.com'), '');
  assert.equal(linkHint(''), '');
  assert.match(linkHint('example.com'), /https:\/\/example\.com/);
  assert.match(linkHint('coming soon'), /https:\/\//);
});

test('typed text stays over newer data from the server', () => {
  const saved = { title: 'Old', subtitle: 'Sub', role: ['Dev'] };
  let edits = edited({}, saved, (now) => ({ ...now, title: 'Typed' }));
  assert.deepEqual(edits, { title: 'Typed' });
  // A picture was uploaded meanwhile: only that field moves.
  assert.deepEqual({ ...saved, subtitle: 'New', ...edits }, { title: 'Typed', subtitle: 'New', role: ['Dev'] });

  edits = edited(edits, saved, (now) => ({ ...now, role: [...now.role, 'Lead'] }));
  assert.deepEqual(edits, { title: 'Typed', role: ['Dev', 'Lead'] });
  assert.ok(hasEdits(edits, saved));
  assert.equal(hasEdits({ title: 'Old', role: ['Dev'] }, saved), false);
  assert.equal(hasEdits({ link: '' }, { link: null }), false);
  assert.equal(hasEdits({ link: '' }, {}), false);
});

test('a save settles what it sent and keeps what was typed since', () => {
  const sent = { title: 'One', role: ['Dev'] };
  assert.deepEqual(settled({ title: 'One', role: ['Dev'], siteLink: 'x' }, sent), { siteLink: 'x' });
  assert.deepEqual(settled({ title: 'One more', role: ['Dev'] }, sent), { title: 'One more' });
});

test('an emptied About section stays empty, and only silence brings the written lists', () => {
  const row = { title: 'A', subtitle: 'B', period: '2024', link: 'https://a.com' };
  const written = { experience: ['e'], achievements: ['a'], education: ['d'] };
  const none = { experience: [], achievement: [], education: [] };

  assert.deepEqual(aboutLists({ ...none, experience: [row] }, false, written), {
    experience: [{ company: 'A', designation: 'B', date: '2024', link: 'https://a.com' }],
    achievements: [],
    education: [],
  });
  assert.equal(aboutLists(none, false, written), written);
  assert.deepEqual(aboutLists(none, true, written), { experience: [], achievements: [], education: [] });
});

test('the build takes every address the server makes', () => {
  const titles = ['BUET OCA', 'Shop: 50% off', '🚀 Launch', 'A/B?C#D', '<b>"x"</b>', 'বাংলা: প্রজেক্ট', '..', '[a] {b} | c', 'a\u200bb', '🚀', 'é'.repeat(255), "Khalid's", 'x\\y', ' '];
  titles.forEach((title) => assert.ok(isSafeSlug(projectValue(title)), title));
});

test('more links are stored without empty rows, and a wrong row is named', () => {
  assert.deepEqual(
    typedLinks([{ url: 'youtu.be/1', label: ' Demo ' }, { url: ' ', label: '' }, { url: 'https://a.com', label: '' }]),
    { links: [{ url: 'https://youtu.be/1', label: 'Demo' }, { url: 'https://a.com' }], wrong: [] }
  );
  assert.deepEqual(typedLinks(undefined), { links: [], wrong: [] });
  assert.deepEqual(
    typedLinks([{ url: 'http://a.com' }, { url: '', label: 'Named' }, { url: 'soon' }, { url: 'a.com' }, { url: 'https://a.com' }, { url: 'https://x@b.com' }]).wrong,
    [0, 1, 2, 4, 5]
  );
});
