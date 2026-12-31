import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { afterEach, test } from 'node:test';
import {
  answersOf, BUILDING, DOORS, EMPTY, firstName, isEmail, jobOf, keepDraft, keptDraft, LIMITS, meantBy, sentenceOf, settled, stillNeeded, TERMS, textOf, tookSince, wrongIn,
} from '../src/components/Letter/answers.js';

const server = createRequire(import.meta.url)('../../server/utils/messageFields.js');

const FULL = {
  ...EMPTY,
  name: ' Sarah Lindqvist ',
  email: 'sarah@example.com',
  message: 'Hi there.\n\nCan we talk?',
  company: 'Northwind',
  role: 'a mobile engineer',
  terms: 'full-time',
  building: ['app', 'ai'],
};
const arrives = (kind, draft) => server.readMessage({ ...answersOf(kind, draft), key: randomUUID(), took: 9000 });

afterEach(() => delete globalThis.sessionStorage);

test('the form and the server have the same limits', () => {
  assert.deepEqual(LIMITS, server.LIMITS);
});

test('the server takes every answer the form can give', () => {
  for (const [kind] of DOORS) {
    assert.equal(arrives(kind, FULL).held, false);
    assert.equal(arrives(kind, { ...EMPTY, name: 'A', email: 'a@b.co', message: 'x' }).row.kind, kind);
  }
  for (const [terms] of TERMS) assert.equal(arrives('role', { ...FULL, terms }).row.terms, terms);
  arrives('project', { ...FULL, building: BUILDING.map(([id]) => id) });
});

test('answers of another door stay behind', () => {
  assert.deepEqual(Object.keys(answersOf('other', FULL)).sort(), ['email', 'kind', 'message', 'name']);
  assert.ok(!('company' in answersOf('project', FULL)));
  assert.ok(!('building' in answersOf('role', FULL)));
});

test('a filled trap reaches the server and is held there', () => {
  assert.equal(arrives('other', { ...FULL, middleName: 'x' }).held, true);
});

test('only the name, the message and the email are needed', () => {
  assert.deepEqual(Object.keys(wrongIn(EMPTY)), ['name', 'email', 'message']);
  assert.deepEqual(wrongIn({ ...EMPTY, name: 'A', message: 'x', email: 'a@b.co' }), {});
  assert.deepEqual(Object.keys(wrongIn({ ...FULL, name: '  ', email: 'sarah@' })), ['name', 'email']);
});

test('letters that nobody sees are no answer, here and on the server', () => {
  for (const nothing of ['\u200b', '\u3164', '\u200d\ufe0f', '\u202e \u2066', '\u0000']) {
    assert.deepEqual(Object.keys(wrongIn({ ...FULL, name: nothing, message: nothing })), ['name', 'message']);
    assert.throws(() => arrives('other', { ...FULL, name: nothing }), { field: 'name' });
  }
  for (const word of ['\u{1f469}\u200d\u{1f4bb}', '\u09a8\u09be\u09ae', '\u05e9\u05dc\u05d5\u05dd', '7']) {
    assert.deepEqual(wrongIn({ ...FULL, name: word, message: word }), {});
    arrives('other', { ...FULL, name: word, message: word });
  }
});

test('half an emoji at the end does not break the way over the own mail', () => {
  assert.doesNotThrow(() => encodeURIComponent(textOf('other', { ...FULL, message: 'Hi \ud83d' })));
  assert.match(textOf('other', { ...FULL, message: 'Hi \u{1f600}' }), /\u{1f600}/u);
});

test('a clock that was set back does not make a person look like a machine', () => {
  assert.equal(tookSince(1000, 9000), 8000);
  assert.ok(tookSince(Date.now() + 3_600_000, Date.now(), 60_000) >= 60_000);
});

test('a full Bengali message fits, whatever the keyboard writes', () => {
  const message = '\u09df'.repeat(LIMITS.message);
  assert.ok(arrives('other', { ...FULL, message }).row.message.length <= LIMITS.message);
});

test('browsers find no field of an address book in the trap', () => {
  const form = readFileSync(new URL('../src/components/Letter/Letter.jsx', import.meta.url), 'utf8');
  const [, trap] = form.match(/<input tabIndex=\{-1\} name='([^']+)'/);
  assert.doesNotMatch(trap, /name|mail|phone|tel|street|address|city|zip|country|company|url/i);
});

test('what the form calls an address the server takes too', () => {
  for (const email of ['a@b.co', 'first.last+tag@mail.example.org', "o'neil@example.ie", 'ü@example.de']) {
    assert.equal(isEmail(email), true, email);
    arrives('other', { ...FULL, email });
  }
  for (const email of ['a', 'a@b', 'a b@c.de', 'a@b..de', 'a@b.de, c@d.ef', '<a@b.de>']) {
    assert.equal(isEmail(email), false, email);
    assert.throws(() => arrives('other', { ...FULL, email }), server.FieldError, email);
  }
});

test('common slips in an address get a better one', () => {
  assert.equal(meantBy('sarah@gmial.com'), 'sarah@gmail.com');
  assert.equal(meantBy('sarah@Hotmail.con'), 'sarah@hotmail.com');
  assert.equal(meantBy('sarah@gmail.com'), '');
  assert.equal(meantBy('@gmial.com'), '');
  assert.equal(meantBy('sarah'), '');
});

test('the same words are ready for a mail', () => {
  assert.equal(
    textOf('project', FULL),
    "Hi Khalid, I want to start a project. I'm Sarah Lindqvist. I'm thinking of a mobile app and something with AI.\n\nHi there.\n\nCan we talk?\n\nYou can write back to sarah@example.com."
  );
  assert.match(textOf('role', FULL), /^Hi Khalid, I want to hire you\. I'm Sarah Lindqvist from Northwind\. We need a mobile engineer\. The work is full-time\.\n/);
});

const said = (kind, draft, at) =>
  sentenceOf(kind, draft, at)
    .map((piece) => (typeof piece === 'string' ? piece : `${piece.before ?? ''}${piece.words || '_'}${piece.after ?? ''}`))
    .join('');

test('somebody who is not sure yet has picked nothing else', () => {
  assert.deepEqual(settled(['app', 'web', 'unsure']), ['unsure']);
  assert.deepEqual(settled(['unsure', 'app']), ['app']);
  assert.deepEqual(settled([]), []);
  const unsure = { ...FULL, building: ['unsure'] };
  assert.equal(said('project', unsure), 'Sarah Lindqvist wants me to build something.');
  assert.match(textOf('project', unsure), /I'm not sure yet what I need\./);
  assert.equal(arrives('project', unsure).row.building, 'unsure');
});

test('the note says the answers as one sentence', () => {
  assert.equal(said('role', EMPTY), '_ from _ wants to hire me as _, _.');
  assert.equal(said('role', FULL), 'Sarah Lindqvist from Northwind wants to hire me as a mobile engineer, full-time.');
  assert.equal(said('project', FULL), "Sarah Lindqvist wants me to build a mobile app and something with AI.");
  assert.equal(said('other', FULL), 'Sarah Lindqvist says hi.');
});

test('optional gaps leave the note once it can be sent, and come back for their field', () => {
  const bare = { ...EMPTY, name: 'Sarah', email: 'a@b.co', message: 'x' };
  assert.equal(said('role', bare), 'Sarah wants to hire me.');
  assert.equal(said('role', bare, 'company'), 'Sarah from _ wants to hire me.');
  assert.equal(said('project', bare), 'Sarah wants me to build something.');
});

test('a job title fits into a sentence', () => {
  assert.equal(jobOf('Mobile engineer'), 'a mobile engineer');
  assert.equal(jobOf('Senior iOS Engineer.'), 'a senior iOS engineer');
  assert.equal(jobOf('React Native developer'), 'a React Native developer');
  assert.equal(jobOf('iOS developer'), 'an iOS developer');
  assert.equal(jobOf('ML engineer'), 'an ML engineer');
  assert.equal(jobOf('UX designer'), 'a UX designer');
  assert.equal(jobOf('the first engineer'), 'the first engineer');
  assert.equal(jobOf('2 engineers'), '2 engineers');
});

test('the form names what is missing', () => {
  assert.equal(stillNeeded(EMPTY), 'I still need your name, your email and a few words from you.');
  assert.equal(stillNeeded({ ...FULL, email: 'sarah@' }), 'I still need your email.');
  assert.equal(stillNeeded(FULL), "That's all I need.");
});

test('only a short real name becomes the headline', () => {
  assert.equal(firstName(' Sarah Lindqvist'), 'Sarah');
  assert.equal(firstName('José'), 'José');
  assert.equal(firstName('Maximilianandersen Long'), '');
  assert.equal(firstName('<b>x</b>'), '');
  assert.equal(firstName('  '), '');
});

test('a draft survives a reload and broken ones do no harm', () => {
  const kept = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, value),
    removeItem: (key) => kept.delete(key),
  };
  assert.equal(keptDraft(), null);
  keepDraft({ kind: 'role', draft: FULL, since: 5 });
  assert.deepEqual(keptDraft(), { kind: 'role', draft: FULL, since: 5 });
  kept.set('letter', '{"kind":"role","draft":{"name":7,"building":"app","email":"a@b.co"}}');
  assert.deepEqual(keptDraft().draft, { ...EMPTY, email: 'a@b.co' });
  kept.set('letter', 'not json');
  assert.equal(keptDraft(), null);
  keepDraft(null);
  assert.equal(kept.size, 0);
});

test('without storage the form still works', () => {
  assert.equal(keptDraft(), null);
  assert.doesNotThrow(() => keepDraft({ kind: 'other', draft: EMPTY }));
});
