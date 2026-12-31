'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const db = require('../models');
const { listLogs } = require('../controllers/logs');

test('a page is a whole number the database can count to', async () => {
  const asked = [];
  db.DeliveryLog.findAndCountAll = async ({ limit, offset }) => {
    asked.push([limit, offset]);
    return { rows: [], count: 0 };
  };
  db.DeliveryLog.count = async () => 0;

  const list = (query) => listLogs({ query }, { json() {} });
  for (const page of ['1.5', 'Infinity', '1e300', '-3', 'x', ['2'], undefined]) await list({ page });
  for (const pageSize of ['1.5', '0.2', 'Infinity', '1e300', '-3', '40']) await list({ pageSize });

  for (const numbers of asked) assert.ok(numbers.every((n) => Number.isSafeInteger(n) && n >= 0), String(numbers));
  assert.deepEqual(asked.at(-1), [40, 0]);
  assert.deepEqual(asked[5], [25, 25]);
});
