'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const childProcess = require('child_process');

const db = require('../models');
const { runAudit, readLast, isDue } = require('../utils/scheduledAudit');

const HOUR = 60 * 60 * 1000;

test('an audit that could not run keeps what the last one found, and comes again sooner', async () => {
  let stored = null;
  db.AppSetting.findByPk = async () => stored && { value: stored };
  db.AppSetting.upsert = async ({ value }) => {
    stored = value;
  };
  let answer = JSON.stringify({ metadata: { vulnerabilities: { high: 2 } } });
  // npm leaves with an error whenever it finds something.
  childProcess.execFile = (file, args, options, done) => done(Object.assign(new Error('exit 1'), { stdout: answer }));

  assert.equal(isDue(await readLast()), true);
  await runAudit();
  const found = await readLast();
  assert.deepEqual(found.vulnerabilities, { high: 2 });
  assert.equal(isDue(found), false);
  assert.equal(isDue(found, Date.now() + 73 * HOUR), true);

  answer = '';
  await runAudit();
  const kept = await readLast();
  assert.deepEqual(kept.vulnerabilities, { high: 2 });
  assert.equal(kept.checkedAt, found.checkedAt);
  assert.equal(isDue(kept), false);
  assert.equal(isDue(kept, Date.now() + 25 * HOUR), true);
});

test('a date nobody can read does not end the audits', () => {
  for (const checkedAt of [undefined, 'never', '']) assert.equal(isDue({ checkedAt }), true);
});
