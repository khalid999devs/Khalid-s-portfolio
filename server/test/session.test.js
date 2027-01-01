'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { hashSync } = require('bcryptjs');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';

const express = require('express');
const cookieParser = require('cookie-parser');
const env = require('../config/env');
const db = require('../models');
const oneAfterTheOther = require('./support/oneAfterTheOther');

// How a session begins and ends, through the real routes. Only the table is a stand-in.

const PASSWORD = 'a password that is long enough';
const table = new Map();
const rowOf = (row) =>
  row && {
    ...row,
    async update(values) {
      Object.assign(this, values);
      Object.assign(table.get(row.id), values);
    },
    async destroy() {
      // Long enough for a second request to count the same rows.
      await new Promise((resolve) => setTimeout(resolve, 20));
      table.delete(row.id);
    },
  };
db.Admin.findByPk = async (id) => rowOf(table.get(id)) ?? null;
db.Admin.findOne = async ({ where }) => rowOf([...table.values()].find(({ userName }) => userName === where.userName)) ?? null;
db.Admin.findAll = async () => [...table.values()].map(rowOf);
oneAfterTheOther(db.Admin.sequelize);
db.Admin.count = async () => table.size;

const app = express();
app.use(express.json());
app.use(cookieParser(env.cookieSecret));
app.use('/api/admin', require('../routers/admin'));
app.use(require('../middlewares/errorHandler'));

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
  table.clear();
  const password = hashSync(PASSWORD, 4);
  table.set(1, { id: 1, userName: 'owner', password });
  table.set(2, { id: 2, userName: 'second', password });
});

const send = (method, path, { cookie, body } = {}) =>
  fetch(`http://127.0.0.1:${server.address().port}/api/admin${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body && JSON.stringify(body),
  });
const cookieOf = (response) => response.headers.getSetCookie()[0]?.split(';')[0];
const signIn = async (userName) => cookieOf(await send('POST', '/login', { body: { userName, password: PASSWORD } }));
const opens = async (cookie) => (await send('GET', '/accounts', { cookie })).status;

test('the cookie is out of reach of scripts and of other sites', async () => {
  const [cookie] = (await send('POST', '/login', { body: { userName: 'owner', password: PASSWORD } })).headers.getSetCookie();
  assert.match(cookie, /; HttpOnly/);
  assert.match(cookie, /; SameSite=Lax/);
});

test('the cookie lives as long as its token', async () => {
  const login = await send('POST', '/login', { body: { userName: 'owner', password: PASSWORD } });
  const [, seconds] = /Max-Age=(\d+)/.exec(login.headers.getSetCookie()[0]);
  const { result } = await (await send('GET', '/auth', { cookie: cookieOf(login) })).json();
  assert.equal(Number(seconds), result.exp - result.iat);
});

test('a new password ends every other session and keeps this one', async () => {
  const [here, elsewhere, second] = [await signIn('owner'), await signIn('owner'), await signIn('second')];
  const changed = await send('PATCH', '/password', {
    cookie: here,
    body: { currentPassword: PASSWORD, newPassword: 'another password, long enough' },
  });
  assert.equal(changed.status, 200);

  assert.equal(await opens(elsewhere), 403);
  assert.equal(await opens(here), 403, 'the cookie from before the change');
  assert.equal(await opens(cookieOf(changed)), 200);
  assert.equal(await opens(second), 200, 'the session of another account');
});

test('a removed administrator is out at once', async () => {
  const [owner, second] = [await signIn('owner'), await signIn('second')];
  assert.equal(await opens(second), 200);

  const removed = await send('DELETE', '/accounts/2', { cookie: owner, body: { currentPassword: PASSWORD } });
  assert.equal(removed.status, 200);
  assert.equal(await opens(second), 403);
});

test('two administrators who remove each other at the same moment leave one', async () => {
  const [owner, second] = [await signIn('owner'), await signIn('second')];
  const body = { currentPassword: PASSWORD };
  const answers = await Promise.all([
    send('DELETE', '/accounts/2', { cookie: owner, body }),
    send('DELETE', '/accounts/1', { cookie: second, body }),
  ]);
  assert.equal(table.size, 1);
  assert.equal(answers.filter(({ status }) => status === 200).length, 1);
});

test('an answer for the admin is not cached, and says nothing about the password', async () => {
  const response = await send('GET', '/auth', { cookie: await signIn('owner') });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { result } = await response.json();
  assert.deepEqual(Object.keys(result).sort(), ['exp', 'iat', 'id', 'role', 'userName']);
});
