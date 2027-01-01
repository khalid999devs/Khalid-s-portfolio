'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { randomUUID } = require('crypto');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';
delete process.env.CONTACT_TO;

// The mail server is a function here, so no test can send anything.
const sent = [];
let refuses = false;
let slow = 0;
const nodemailer = require('nodemailer');
nodemailer.createTransport = () => ({
  sendMail: async (mail) => {
    await new Promise((resolve) => setTimeout(resolve, slow));
    if (refuses) throw Object.assign(new Error('451 not now'), { code: 'EENVELOPE' });
    sent.push(mail);
    return { response: '250 ok', accepted: [mail.to] };
  },
});

const express = require('express');
const cookieParser = require('cookie-parser');
const env = require('../config/env');
const db = require('../models');
const rows = require('./support/messageTable')(db);
db.DeliveryLog.create = async () => {};
const router = require('../routers/messages');
const errorHandler = require('../middlewares/errorHandler');
const { giveSession } = require('./support/adminAccount');
const { mailed, mailOf, mailWaiting, WAITS } = require('../utils/messageMail');

// The real router, limiter, checks and controllers over a real socket.

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: env.messageBodyLimit }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(env.cookieSecret));
app.get('/session', giveSession);
app.use('/api/messages', router);
app.use(errorHandler);

const ORIGIN = env.allowedOrigins[0];
let server;
let base;
let cookie;
let visitor = 0;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  cookie = (await fetch(`${base}/session`)).headers.getSetCookie()[0].split(';')[0];
});
test.after(() => new Promise((resolve) => server.close(resolve)));
test.beforeEach(() => {
  rows.length = 0;
  sent.length = 0;
  refuses = false;
  slow = 0;
});

const letter = (changes = {}) => ({
  kind: 'role',
  key: randomUUID(),
  took: 60000,
  name: 'Sara Lind',
  email: 'sara@example.com',
  message: 'We build a running app.',
  ...changes,
});

const post = async (body, { headers = {}, ip = `203.0.113.${(visitor = (visitor % 250) + 1)}` } = {}) => {
  const response = await fetch(`${base}/api/messages`, {
    method: 'POST',
    headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'X-Forwarded-For': ip, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};
const admin = async (method, path = '', body) => {
  const response = await fetch(`${base}/api/messages${path}`, {
    method,
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};
// The mail leaves after the answer.
const settled = async (done) => {
  for (let i = 0; i < 100 && !done(); i += 1) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.ok(done(), 'it never happened');
};

test('a message is stored and mailed to the owner, and a reply goes to the visitor', async () => {
  const { status, body } = await post(letter({ company: 'Acme', role: 'a mobile engineer', terms: 'contract' }));
  assert.equal(status, 201);
  assert.deepEqual(body, { succeed: true });
  await settled(() => rows[0]?.mailState === 'sent');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'khalidahammeduzzal@gmail.com');
  assert.deepEqual(sent[0].replyTo, { name: 'Sara Lind', address: 'sara@example.com' });
  assert.equal(sent[0].subject, 'Sara Lind from Acme wants to hire you, a mobile engineer');
  assert.match(sent[0].text, /We build a running app\.[\s\S]*Terms contract/);
  assert.equal(rows[0].nextMailAt, null);
});

test('every kind keeps its own answers and no others', async () => {
  assert.equal((await post(letter({ kind: 'project', building: ['ai', 'app'] }))).status, 201);
  assert.equal(rows[0].building, 'app,ai');
  assert.equal((await post(letter({ kind: 'other' }))).status, 201);
  assert.equal((await post(letter({ kind: 'other', company: 'Acme' }))).status, 400);
  assert.equal((await post(letter({ kind: 'project', terms: 'contract' }))).status, 400);
});

test('what is wrong is named with its field and nothing is stored', async () => {
  const cases = [
    [{ kind: 'boss' }, 'kind'],
    [{ name: '   ' }, 'name'],
    [{ name: 'x'.repeat(81) }, 'name'],
    [{ name: ['Sara'] }, 'name'],
    [{ message: '\n \n' }, 'message'],
    [{ message: 'x'.repeat(4001) }, 'message'],
    [{ message: { $gt: '' } }, 'message'],
    [{ email: undefined }, 'email'],
    [{ email: 'sara@example' }, 'email'],
    [{ email: 'a@b.co, c@d.co' }, 'email'],
    [{ email: 'Sara <sara@example.com>' }, 'email'],
    [{ email: 'sara@example.com\r\nBcc: other@example.com' }, 'email'],
    [{ email: `${'a'.repeat(250)}@b.co` }, 'email'],
    [{ terms: 'forever' }, 'terms'],
    [{ kind: 'project', building: ['app', 'bomb'] }, 'building'],
    [{ kind: 'project', building: 'app' }, 'building'],
    [{ kind: 'project', stage: 'idea' }, null],
    [{ key: 'short' }, null],
    [{ took: 'long' }, null],
    [{ mailState: 'sent' }, null],
  ];
  for (const [changes, field] of cases) {
    const { status, body } = await post(letter(changes));
    assert.equal(status, 400, JSON.stringify(changes).slice(0, 80));
    assert.equal(body.field, field);
    assert.ok(body.msg.length > 10);
  }
  assert.equal((await post('[]')).status, 400);
  assert.equal((await post('{"kind"')).status, 400);
  assert.equal(rows.length, 0);
});

test('nothing a visitor types can add a header or markup to the mail', () => {
  const { readMessage } = require('../utils/messageFields');
  const { row } = readMessage(
    letter({
      name: 'Sara\r\nBcc: other@example.com\u202e\u0000',
      company: '<img src=x onerror=alert(1)>',
      message: '<script>alert(1)</script>\r\n<a href="javascript:x">y</a>',
    })
  );
  assert.equal(row.name, 'Sara Bcc: other@example.com');
  const { htmlCreator } = require('../utils/htmlTemplates');
  const mail = mailOf(row);
  const { subject, body } = htmlCreator(mail);
  assert.doesNotMatch(subject, /[\r\n]/);
  assert.doesNotMatch(body, /<script|<img|<a href="javascript/i);
  assert.match(body, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test('line breaks and every script survive', async () => {
  await post(letter({ kind: 'other', name: 'আয়েশা', message: 'এক\r\nদুই\n\n\n\n\nThree 👋' }));
  assert.equal(rows[0].name, 'আয়েশা'.normalize('NFC'));
  assert.equal(rows[0].message, 'এক\nদুই\n\n\nThree 👋');
});

test('only the site itself may write, and only as JSON', async () => {
  assert.equal((await post(letter(), { headers: { Origin: 'https://evil.example' } })).status, 403);
  const form = await fetch(`${base}/api/messages`, {
    method: 'POST',
    headers: { Origin: ORIGIN, 'X-Forwarded-For': '203.0.113.251' },
    body: new URLSearchParams({ kind: 'other', name: 'x' }),
  });
  assert.equal(form.status, 400);
  assert.equal(rows.length, 0);
});

test('the same letter sent twice is one message and one mail', async () => {
  const twice = letter();
  const answers = await Promise.all([post(twice), post(twice)]);
  assert.deepEqual(answers.map(({ status }) => status), [201, 201]);
  await settled(() => rows[0].mailState === 'sent');
  assert.equal(rows.length, 1);
  assert.equal(sent.length, 1);
});

test('a machine gets the same answer, and its message is held and not mailed', async () => {
  for (const changes of [{ middleName: 'Bot' }, { took: 300 }]) {
    const { status, body } = await post(letter(changes));
    assert.equal(status, 201);
    assert.deepEqual(body, { succeed: true });
  }
  await mailWaiting(new Date(Date.now() + 1e9));
  assert.deepEqual(rows.map(({ box, mailState }) => [box, mailState]), [['held', 'off'], ['held', 'off']]);
  assert.equal(sent.length, 0);
});

test('one address can send eight in a while and others are not held up', async () => {
  const ip = '198.51.100.7';
  for (let i = 0; i < 8; i += 1) assert.equal((await post(letter(), { ip })).status, 201);
  const { status, body } = await post(letter(), { ip });
  assert.equal(status, 429);
  assert.match(body.msg, /Too many requests/);
  assert.equal((await post(letter(), { ip: '198.51.100.8' })).status, 201);
  assert.equal(rows.length, 9);
});

test('a body beyond the limit is refused', async () => {
  assert.equal((await post(letter({ message: 'x'.repeat(40000) }))).status, 413);
});

test('a mail server that says no does not lose the message, and it is mailed later', async () => {
  refuses = true;
  assert.equal((await post(letter())).status, 201);
  await settled(() => rows[0].mailError);
  assert.equal(rows[0].mailState, 'waiting');
  assert.match(rows[0].mailError, /451 not now/);

  refuses = false;
  assert.equal(await mailWaiting(), 0, 'it is not due yet');
  const later = new Date(Date.now() + WAITS[0] + 1000);
  assert.equal(await mailWaiting(later), 1);
  assert.equal(rows[0].mailState, 'sent');
  assert.equal(rows[0].mailError, null);
  assert.equal(await mailWaiting(new Date(later.getTime() + 1e9)), 0);
  assert.equal(sent.length, 1);
});

test('it stops trying after the last wait, and the panel can start it again', async () => {
  refuses = true;
  await post(letter());
  await settled(() => rows[0].mailError);
  let now = Date.now();
  for (let i = 1; i < WAITS.length; i += 1) {
    now += WAITS[i - 1] + 1000;
    assert.equal(rows[0].mailState, 'waiting', `before try ${i + 1}`);
    await mailWaiting(new Date(now));
  }
  assert.equal(rows[0].mailTries, WAITS.length);
  assert.equal(rows[0].mailState, 'failed');

  refuses = false;
  assert.equal((await admin('POST', '/1/mail')).body.succeed, true);
  assert.equal(rows[0].mailState, 'sent');
  assert.equal((await admin('POST', '/1/mail')).status, 400);
});

test('two processes never mail the same message', async () => {
  refuses = true;
  await post(letter());
  await settled(() => rows[0].mailError);
  refuses = false;
  const { mailMessage } = require('../utils/messageMail');
  const [row] = await db.Message.findAll({ where: {}, limit: 1 });
  const outcomes = await Promise.all([mailMessage(row), mailMessage(row)]);
  assert.deepEqual(outcomes.sort(), [false, true]);
  assert.equal(sent.length, 1);
});

test('only the administrator reads, changes and deletes', async () => {
  await post(letter());
  for (const [method, path] of [['GET', ''], ['PATCH', '/1'], ['POST', '/1/mail'], ['DELETE', '/1']]) {
    assert.equal((await fetch(`${base}/api/messages${path}`, { method })).status, 403, `${method} ${path}`);
  }
  const { body } = await admin('GET');
  assert.equal(body.result[0].message, 'We build a running app.');
  assert.equal(body.totals.unread, 1);
  assert.equal((await admin('PATCH', '/1', { read: true })).status, 200);
  assert.equal((await admin('GET')).body.totals.unread, 0);
  await admin('PATCH', '/1', { box: 'archive' });
  assert.equal((await admin('GET')).body.result.length, 0);
  assert.equal((await admin('GET', '?box=archive')).body.result.length, 1);
  assert.equal((await admin('PATCH', '/1', { box: 'held' })).status, 400);
  assert.equal((await admin('PATCH', '/1', { read: 'yes' })).status, 400);
  assert.equal((await admin('PATCH', '/1', {})).status, 400);
  assert.equal((await admin('GET', '?box=trash')).status, 400);
  assert.equal((await admin('DELETE', '/x')).status, 400);
  assert.equal((await admin('DELETE', '/1')).status, 200);
  assert.equal((await admin('DELETE', '/1')).status, 404);
});

test('a name or a message that nobody can see is empty', async () => {
  const unseen = ['\u200d\u200c', '\u3164', '\u00ad', '\u0301\u0301', '\ufe0f', '\u2800', '\u00a0 \u3000'];
  for (const text of unseen) {
    for (const field of ['name', 'message']) {
      const answer = await post(letter({ [field]: text }));
      assert.equal(answer.status, 400, `${field} ${escape(text)}`);
      assert.equal(answer.body.field, field);
    }
  }
  assert.equal(rows.length, 0);
  for (const text of ['👩‍👩‍👧‍👦', '❤️', 'মা', '東', '?']) assert.equal((await post(letter({ name: text }))).status, 201, text);
});

test('any page number of the list gets an answer', async (t) => {
  const find = db.Message.findAndCountAll;
  t.after(() => {
    db.Message.findAndCountAll = find;
  });
  db.Message.findAndCountAll = (query) => {
    assert.ok(Number.isSafeInteger(query.offset), `offset ${query.offset}`);
    return find(query);
  };
  for (const page of ['1e300', '-5', 'abc', '99999999999999999999']) {
    assert.equal((await admin('GET', `?page=${page}`)).status, 200, page);
  }
});

test('a long subject never ends in half an emoji', () => {
  const { info } = mailOf({ kind: 'role', name: 'a'.repeat(76), company: '😀'.repeat(60), role: '', email: 'a@example.com', message: 'x' });
  assert.ok(info.subject.isWellFormed());
});

test('a flood from many addresses reaches neither the mailbox nor the disk', async () => {
  const addressOf = (i) => `2001:db8:${i.toString(16)}::1`;
  const before = new Date(Date.now() - 61 * 60 * 1000);
  const old = Array.from({ length: 30 }, () => ({ box: 'inbox', mailState: 'sent', sendKey: randomUUID(), createdAt: before }));
  rows.push(...old);

  for (let i = 0; i < 30; i += 1) assert.equal((await post(letter(), { ip: addressOf(i) })).status, 201);
  const fresh = rows.slice(old.length);
  await settled(() => fresh.filter(({ mailState }) => mailState === 'sent').length === 20);
  // The rest is there to read, but nobody is mailed about it.
  assert.deepEqual(fresh.slice(20).map(({ box, mailState }) => [box, mailState]), Array(10).fill(['held', 'off']));
  assert.equal(sent.length, 20);

  rows.push(...Array.from({ length: 2000 }, () => ({ box: 'held', mailState: 'off', sendKey: randomUUID(), createdAt: new Date() })));
  const full = rows.length;
  const refused = await post(letter(), { ip: addressOf(99) });
  assert.equal(refused.status, 429);
  assert.ok(refused.body.msg.length > 10);
  assert.equal(rows.length, full);
});

test('a letter of nothing but blanks costs no time', () => {
  const { manyLines } = require('../utils/plainText');
  const blanks = ' \t'.repeat(15000);
  const from = performance.now();
  assert.equal(manyLines(`a${blanks}b${blanks}\n${blanks}c`), `a${blanks}b\n${blanks}c`);
  // Under a millisecond, and over a second when each blank starts its own search.
  assert.ok(performance.now() - from < 200);
});

test('a double click on mail again mails once, and both are told', async () => {
  refuses = true;
  await post(letter());
  await settled(() => rows[0]?.mailTries === 1 && rows[0].mailError);
  refuses = false;
  slow = 20;
  const answers = await Promise.all([admin('POST', '/1/mail'), admin('POST', '/1/mail')]);
  assert.equal(sent.length, 1);
  assert.deepEqual(answers.map(({ body }) => body.succeed), [true, true]);
});

test('a mail server that answers after the next try is due still gets one mail', async () => {
  slow = 60;
  await post(letter());
  await settled(() => rows[0]?.mailTries === 1);
  await mailWaiting(new Date(Date.now() + WAITS[0] + 1000));
  await settled(() => rows[0].mailState === 'sent');
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(sent.length, 1);
});

test('the end of the process waits for the mail that is leaving', async () => {
  slow = 40;
  await post(letter());
  await settled(() => rows[0]?.mailTries === 1);
  await mailed();
  assert.equal(rows[0].mailState, 'sent');
});
