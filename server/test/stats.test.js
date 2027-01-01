'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const db = require('../models');
const { getStats } = require('../controllers/stats');

test('a partly delivered batch counts as failed, in the totals and in its day', async (t) => {
  for (const name of ['projects', 'AboutEntry', 'Admin', 'Post', 'Message', 'DeliveryLog']) {
    t.mock.method(db[name], 'count', async () => 0);
    t.mock.method(db[name], 'findAll', async () => []);
  }
  const day = new Date().toISOString().slice(0, 10);
  const statuses = [['succeeded', 5], ['failed', 2], ['partial', 3]];
  t.mock.method(db.DeliveryLog, 'findAll', async ({ group }) =>
    statuses.map(([status, count]) => (String(group).includes('channel') ? { channel: 'email', status, count } : { day, status, count }))
  );

  let answer;
  await getStats({}, { json: (body) => (answer = body.result) });
  assert.deepEqual(answer.delivery, { email: { succeeded: 5, failed: 5 }, sms: { succeeded: 0, failed: 0 } });
  assert.deepEqual(answer.series.at(-1), { day, succeeded: 5, failed: 5 });
});
