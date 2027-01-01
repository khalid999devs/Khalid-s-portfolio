'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } = require('fs');
const { tmpdir } = require('os');
const { dirname, join } = require('path');
const { Op } = require('sequelize');

const scratch = mkdtempSync(join(tmpdir(), 'housekeeping-'));
process.env.UPLOADS_DIR = join(scratch, 'uploads');

const db = require('../models');
const { cleanUp, MOST_ROWS } = require('../utils/housekeeping');

test.after(() => rmSync(scratch, { recursive: true, force: true }));

const HEX = 'a'.repeat(32);
const put = (name, minutes) => {
  const file = join(scratch, 'uploads', name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, 'x');
  const at = new Date(Date.now() - minutes * 60_000);
  utimesSync(file, at, at);
};

/** A table of `count` rows that were numbered from 1. */
const table = (t, Model, count) => {
  const removed = [];
  t.mock.method(Model, 'findAll', async ({ where, order, offset, limit }) => {
    assert.deepEqual([order, limit], [[['id', 'DESC']], 1]);
    return count > offset ? [{ id: count - offset, where }] : [];
  });
  t.mock.method(Model, 'destroy', async ({ where }) => {
    removed.push(where);
    return where.id[Op.lte];
  });
  return removed;
};

test('an upload the end of the process cut off goes, every other file stays', async (t) => {
  for (const Model of [db.DeliveryLog, db.Message]) table(t, Model, 0);
  t.mock.method(console, 'log', () => {});
  put(`projects/7/videos/videos_${HEX}.upload`, 90);
  put(`projects/7/videos/videos_${'b'.repeat(32)}.upload`, 5);
  put(`projects/7/videos/videos_${HEX}.mp4`, 9000);
  put('projects/7/videos/my.upload', 9000);

  await cleanUp();
  assert.deepEqual(readdirSync(join(scratch, 'uploads/projects/7/videos')).sort(), [
    'my.upload',
    `videos_${HEX}.mp4`,
    `videos_${'b'.repeat(32)}.upload`,
  ]);
});

test('of the logs and the held messages only the newest stay', async (t) => {
  t.mock.method(console, 'log', () => {});
  const logs = table(t, db.DeliveryLog, MOST_ROWS + 5);
  const messages = table(t, db.Message, MOST_ROWS);
  await cleanUp();
  assert.deepEqual(logs, [{ id: { [Op.lte]: 5 } }]);
  assert.deepEqual(messages, []);
});

test('only held messages are ever counted or removed', async (t) => {
  t.mock.method(console, 'log', () => {});
  table(t, db.DeliveryLog, 0);
  const messages = table(t, db.Message, MOST_ROWS + 1);
  await cleanUp();
  assert.equal(db.Message.findAll.mock.calls[0].arguments[0].where.box, 'held');
  assert.equal(messages[0].box, 'held');
});

test('one job that fails does not stop the others', async (t) => {
  t.mock.method(console, 'log', () => {});
  const failed = t.mock.method(console, 'error', () => {});
  t.mock.method(db.DeliveryLog, 'findAll', async () => {
    throw new Error('connection lost');
  });
  const messages = table(t, db.Message, MOST_ROWS + 1);
  await cleanUp();
  assert.equal(failed.mock.callCount(), 1);
  assert.equal(messages.length, 1);
});
