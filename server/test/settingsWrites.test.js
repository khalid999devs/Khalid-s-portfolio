'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';

const express = require('express');
const cookieParser = require('cookie-parser');
const env = require('../config/env');
const db = require('../models');
const errorHandler = require('../middlewares/errorHandler');
const { giveSession } = require('./support/adminAccount');
const oneAfterTheOther = require('./support/oneAfterTheOther');

// The writes behind the Settings page, over a socket. Only the tables are stand-ins.

const saved = [];

db.settings.create = async (values) => {
  saved.push(values);
  return db.settings.build({ id: 1, ...values });
};
db.settings.count = async () => 0;
db.settings.findByPk = async (id) =>
  Number(id) === 1 ? { update: async (values) => saved.push(values) } : null;
oneAfterTheOther(db.sequelize);
const calls = [];
db.AboutEntry.findAll = async ({ transaction, lock }) => {
  calls.push(transaction && lock ? 'lock' : 'read');
  return [3, 1, 2].map((id) => db.AboutEntry.build({ id }));
};
db.AboutEntry.update = async ({ displayOrder }, { where }) => {
  calls.push(`start ${where.id}=${displayOrder}`);
  await new Promise(setImmediate);
  calls.push(`end ${where.id}`);
};
db.AboutEntry.increment = async () => {};
db.AboutEntry.create = async (values) => {
  saved.push(values);
  return db.AboutEntry.build({ id: 1, ...values });
};
db.AboutEntry.findByPk = async (id) => {
  const entry = db.AboutEntry.build({ id, section: 'experience', title: 'Before' }, { isNewRecord: false });
  entry.update = async (values) => saved.push(values);
  return entry;
};

const app = express();
app.use(express.json());
app.use(cookieParser(env.cookieSecret));
app.get('/session', giveSession);
app.use('/api/settings', require('../routers/settings'));
app.use('/api/about', require('../routers/about'));
app.use(errorHandler);

let server;
let base;
let cookie;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  const session = await fetch(`${base}/session`);
  cookie = session.headers.getSetCookie()[0].split(';')[0];
});

test.beforeEach(() => {
  saved.length = 0;
});

test.after(() => {
  server.closeAllConnections();
  server.close();
});

const send = async (method, path, body) => {
  const response = await fetch(base + path, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const WRITES = [
  ['POST', '/api/settings/add'],
  ['PATCH', '/api/settings/edit/1'],
];

test('blank technologies are left out and the others are stored as they are', async () => {
  const technologies = { Languages: ['', 'C++', '  ', null, 'next js'], Frontend: [' '], Backend: ['REST  API'] };

  for (const [method, path] of WRITES) {
    saved.length = 0;
    const answer = await send(method, path, { technologies });

    assert.equal(answer.status, 200, path);
    assert.equal(saved.length, 1, path);
    assert.deepEqual(JSON.parse(saved[0].technologies), {
      Languages: ['C++', 'next js'],
      Frontend: [],
      Backend: ['REST  API'],
    });
  }
});

test('technologies in another shape are refused and nothing is stored', async () => {
  for (const [method, path] of WRITES) {
    for (const technologies of [undefined, null, 'React', [null], { Languages: 'React' }, { Languages: [7] }]) {
      const answer = await send(method, path, { technologies });
      assert.equal(answer.status, 400, `${path} ${JSON.stringify(technologies)}`);
    }
    const long = await send(method, path, { technologies: { Languages: ['x'.repeat(65535)] } });
    assert.equal(long.status, 400);
  }
  assert.deepEqual(saved, []);
});

test('an about entry longer than its column is refused with the name of the field', async () => {
  for (const [field, most] of [['title', 255], ['subtitle', 255], ['period', 128], ['link', 512]]) {
    for (const [method, path, body] of [
      ['POST', '/api/about', { section: 'experience', title: 'A title' }],
      ['PATCH', '/api/about/1', {}],
    ]) {
      saved.length = 0;
      const text = (length) => (field === 'link' ? 'https://' : '').padEnd(length, 'x');
      const long = await send(method, path, { ...body, [field]: text(most + 1) });
      assert.equal(long.status, 400, `${method} ${field}`);
      assert.match(long.body.msg, new RegExp(`${field}.*${most}`, 'i'));
      assert.deepEqual(saved, []);

      const fits = await send(method, path, { ...body, [field]: text(most) });
      assert.ok(fits.status < 300, `${method} ${field}`);
      assert.equal(saved[0][field], text(most));
    }
  }

  const odd = await send('PATCH', '/api/about/1', { link: { a: 1 } });
  assert.equal(odd.status, 400);
});

test('about entries keep one line per field, and a title of invisible characters is none', async () => {
  const answer = await send('POST', '/api/about', { section: 'experience', title: 'A\nrole\u0000', subtitle: '\u202eback', link: ' ' });
  assert.equal(answer.status, 201);
  assert.equal(saved[0].title, 'A role');
  assert.equal(saved[0].subtitle, 'back');
  assert.equal(saved[0].link, null);
  for (const title of ['\u200b', '   ', 7, null, ['x']]) {
    assert.equal((await send('PATCH', '/api/about/1', { title })).status, 400, JSON.stringify(title));
  }
});

test('an about link that is no web address is refused', async () => {
  for (const link of ['javascript:alert(1)', 'data:text/html,x', 'not a link']) {
    assert.equal((await send('PATCH', '/api/about/1', { link })).status, 400, link);
  }
  saved.length = 0;
  assert.equal((await send('PATCH', '/api/about/1', { link: 'https://example.com/a' })).status, 200);
  assert.equal(saved[0].link, 'https://example.com/a');
});

test('site settings are one row, and only the technologies are written', async () => {
  const row = { technologies: { Languages: ['C++'] }, resume: 'uploads/../secret', id: 9 };
  await send('POST', '/api/settings/add', row);
  assert.deepEqual(saved[0], { id: 1, technologies: '{"Languages":["C++"]}' });

  saved.length = 0;
  db.settings.count = async () => 1;
  assert.equal((await send('POST', '/api/settings/add', row)).status, 409);
  assert.deepEqual(saved, []);
  db.settings.count = async () => 0;
});

test('a double click on the first save makes one row', async (t) => {
  let rows = 0;
  t.mock.method(db.settings, 'count', async () => 0);
  t.mock.method(db.settings, 'create', async (values) => {
    if (values.id !== undefined && rows > 0) throw Object.assign(new Error('taken'), { name: 'SequelizeUniqueConstraintError' });
    rows += 1;
    return db.settings.build(values);
  });
  const add = () => send('POST', '/api/settings/add', { technologies: { Languages: ['C++'] } });
  const answers = await Promise.all([add(), add()]);
  assert.equal(rows, 1);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
});

test('technologies nobody can read do not take the page down', async (t) => {
  for (const technologies of ['not json', 'null', '']) {
    t.mock.method(db.settings, 'findAll', async () => [db.settings.build({ id: 1, technologies })]);
    const response = await fetch(`${base}/api/settings`);
    assert.equal(response.status, 200, technologies);
    assert.deepEqual((await response.json()).result.technologies, {});
  }
});

test('an order of entries takes its rows first, then one after the other', async () => {
  calls.length = 0;
  const answer = await send('PATCH', '/api/about/reorder', { section: 'experience', order: [2, 3, 1] });
  assert.equal(answer.status, 200, answer.body.msg);
  assert.deepEqual(calls, ['lock', 'start 2=0', 'end 2', 'start 3=1', 'end 3', 'start 1=2', 'end 1']);

  const foreign = await send('PATCH', '/api/about/reorder', { section: 'experience', order: [2, 9] });
  assert.equal(foreign.status, 400);
});

test('settings that are not there are not saved in silence', async () => {
  const answer = await send('PATCH', '/api/settings/edit/2', { technologies: { Languages: [] } });
  assert.equal(answer.status, 404);
  assert.deepEqual(saved, []);
});
