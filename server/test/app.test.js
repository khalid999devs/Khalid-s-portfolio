'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { createHmac } = require('crypto');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP = 'http://localhost:5173,https://site.test';
process.env.TRUST_PROXY_HOPS = '1';

// The whole app as it starts, up to the moment it would open its port.

const db = require('../models');
db.sequelize.authenticate = () => new Promise(() => {});
db.projects.findAll = async () => [];
const created = [];
db.projects.findOne = async () => null;
db.projects.create = async (values) => {
  created.push(values);
  return db.projects.build(values);
};
const app = require('../index');
const { account } = require('./support/adminAccount');
const { openSession } = require('../utils/adminSession');
const env = require('../config/env');

// A signed cookie, as cookie-parser reads it.
const signed = (value) => `s:${value}.${createHmac('sha256', env.cookieSecret).update(value).digest('base64').replace(/=+$/, '')}`;
const cookie = `token=${encodeURIComponent(signed(openSession(account)))}`;

let server;
let visitor = 0;
test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
});
test.after(() => {
  server.closeAllConnections();
  server.close();
});

const send = async (method, path, { headers = {}, from = `10.0.0.${++visitor}`, body } = {}) => {
  const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-forwarded-for': from, ...headers },
    body,
  });
  return { status: response.status, headers: response.headers, body: await response.text() };
};

const project = JSON.stringify({ title: 'New', subtitle: 'One' });

test('a write is taken from the site itself and from nowhere else', async () => {
  for (const origin of ['https://evil.test', 'https://old.site.test', 'http://site.test', 'null', undefined]) {
    const answer = await send('POST', '/api/projects/create', { headers: { cookie, ...(origin ? { origin } : {}) }, body: project });
    assert.equal(answer.status, 403, String(origin));
  }
  assert.deepEqual(created, []);

  const own = await send('POST', '/api/projects/create', { headers: { cookie, origin: 'https://site.test' }, body: project });
  assert.equal(own.status, 200);
  assert.equal(own.headers.get('access-control-allow-origin'), 'https://site.test');
  assert.equal(created.length, 1);
});

test('reading works from anywhere, also the read that is a POST', async () => {
  assert.equal((await send('GET', '/api/projects')).status, 200);
  assert.equal((await send('POST', '/api/projects', { body: '{"mode":"all"}' })).status, 200);
});

test('a form cannot be read as a request of the panel', async () => {
  const form = { cookie, origin: 'https://site.test', 'content-type': 'application/x-www-form-urlencoded' };
  assert.equal((await send('POST', '/api/projects/create', { headers: form, body: 'title=New&subtitle=One' })).status, 400);
});

test('whoever is over the limit is refused before the body is read', async () => {
  const headers = { origin: 'https://site.test' };
  const from = '10.9.9.9';
  let last;
  for (let i = 0; i <= 600; i++) last = await send('GET', '/api/nothing', { from });
  assert.equal(last.status, 429);
  assert.equal((await send('POST', '/api/projects', { from, headers, body: 'no json' })).status, 429);
});

test('no answer says what runs here', async () => {
  const { headers } = await send('GET', '/api/projects');
  assert.equal(headers.get('x-powered-by'), null);
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.match(headers.get('content-security-policy'), /default-src 'none'/);
});
