'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';

const db = require('../models');
const { stop } = require('../utils/shutdown');
const { recordVisit } = require('../utils/visitTracker');

const listening = async (handler) => {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}` };
};

test('the end answers what is under way, keeps the last visits and closes the database', async (t) => {
  const order = [];
  t.mock.method(db.Visit, 'bulkCreate', async (rows) => order.push(`${rows.length} visits`));
  t.mock.method(db.sequelize, 'close', async () => order.push('database'));
  const { server, url } = await listening((req, res) => setTimeout(() => res.end('whole'), 50));

  const answer = fetch(url).then((response) => response.text());
  await new Promise((resolve) => server.once('request', resolve));
  recordVisit({ path: '/', ip: '10.0.0.1', userAgent: 'x' });
  await stop(server);
  assert.equal(await answer, 'whole');
  assert.deepEqual(order, ['1 visits', 'database']);
  await assert.rejects(fetch(url));
});

test('what takes too long is cut off', async (t) => {
  t.mock.method(db.sequelize, 'close', async () => {});
  const { server, url } = await listening(() => {});
  const answer = fetch(url);
  const cut = assert.rejects(answer);
  await new Promise((resolve) => server.once('request', resolve));
  await stop(server, { graceMs: 20 });
  await cut;
});
