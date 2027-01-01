'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { Op } = require('sequelize');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';

const express = require('express');
const db = require('../models');
const { flush, purgeOldVisits, recordVisit } = require('../utils/visitTracker');

// The visit counter anybody can write to. Only the table is a stand-in.

const rows = [];
db.Visit.bulkCreate = async (batch) => rows.push(...batch);

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use('/api/visits', require('../routers/visits'));

let server;
test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
});
test.after(() => {
  server.closeAllConnections();
  server.close();
});
test.beforeEach(() => {
  rows.length = 0;
});

const visit = async (body, from = '10.0.0.1') =>
  (
    await fetch(`http://127.0.0.1:${server.address().port}/api/visits`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': from },
      body: JSON.stringify(body),
    })
  ).status;

test('only an address of the site is counted, without what follows it', async () => {
  for (const path of ['/', '/blog/a-post', '/singleProject/one@3', '/blog?tag=secret', '/about-me#part']) await visit({ path });
  for (const path of ['javascript:1', 'https://evil.test/', '//evil.test', 'blog', '', ' /', '/a b', '/a\nb', 5, ['/'], undefined]) {
    assert.equal(await visit({ path }), 202);
  }
  await flush();
  assert.deepEqual(rows.map(({ path }) => path), ['/', '/blog/a-post', '/singleProject/one@3', '/blog', '/about-me']);
});

test('one address cannot count without end', async () => {
  const answers = [];
  for (let i = 0; i < 130; i += 1) answers.push(await visit({ path: '/' }, '10.0.0.2'));
  assert.equal(answers.filter((status) => status === 202).length, 120);
  assert.equal(answers.at(-1), 429);
  assert.equal(await visit({ path: '/' }, '10.0.0.3'), 202);
  await flush();
});

test('a day has a most, whoever counts', async () => {
  for (let i = 0; i < 25000; i += 1) {
    recordVisit({ path: '/', ip: String(i) });
    if (i % 400 === 0) await flush();
  }
  await flush();
  assert.ok(rows.length <= 20000 && rows.length > 19000, String(rows.length));
});

test('visits are deleted by the chosen age, and none while that cannot be read', async (t) => {
  let before = null;
  t.mock.method(db.Visit, 'destroy', async ({ where }) => {
    before = where.createdAt[Op.lt];
    return 0;
  });
  t.mock.method(console, 'error', () => {});
  const read = t.mock.method(db.AppSetting, 'findByPk', async () => ({ value: '365' }));
  await purgeOldVisits();
  assert.equal(Math.round((Date.now() - before) / 86_400_000), 365);

  before = null;
  read.mock.mockImplementation(async () => {
    throw new Error('connection lost');
  });
  await purgeOldVisits();
  assert.equal(before, null);
});
