'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';

const express = require('express');
const db = require('../models');
const asked = [];
db.Admin.findOne = async ({ where }) => {
  asked.push(where.userName);
  return null;
};

const app = express();
app.use(express.json());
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

const login = (body) =>
  fetch(`http://127.0.0.1:${server.address().port}/api/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });

test('a login that is no text is refused before the table is asked', async () => {
  const odd = [undefined, {}, [], { userName: 'a' }, { userName: { a: 1 }, password: 'x' }, { userName: ['a'], password: 'x' }, { userName: 'a', password: 5 }, { userName: 'a', password: { length: 3 } }];
  for (const body of odd) assert.equal((await login(body)).status, 400, JSON.stringify(body));
  assert.deepEqual(asked, []);
  assert.equal((await login({ userName: "' OR 1=1 --", password: 'x'.repeat(5000) })).status, 401);
});
