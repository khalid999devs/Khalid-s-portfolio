'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { Op } = require('sequelize');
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

test('the totals are those of the channel that is shown', async () => {
  const sent = [
    { channel: 'email', status: 'succeeded' },
    { channel: 'email', status: 'failed' },
    { channel: 'sms', status: 'partial' },
  ];
  db.DeliveryLog.findAndCountAll = async () => ({ rows: [], count: 0 });
  db.DeliveryLog.count = async ({ where: { channel, status } = {} } = {}) =>
    sent.filter((one) => (!channel || one.channel === channel) && (!status || status[Op.in].includes(one.status))).length;

  const totals = async (query) => {
    let said;
    await listLogs({ query }, { json: (body) => (said = body.totals) });
    return said;
  };
  assert.deepEqual(await totals({ channel: 'email' }), { all: 2, failed: 1 });
  assert.deepEqual(await totals({ channel: 'sms', status: 'succeeded' }), { all: 1, failed: 1 });
  assert.deepEqual(await totals({}), { all: 3, failed: 2 });
});
