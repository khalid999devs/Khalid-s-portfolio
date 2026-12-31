const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { stayAwake } = require('../utils/stayAwake');

test('under LiteSpeed the idle limits are lifted', () => {
  const env = { LSAPI_PGRP_MAX_IDLE: '300', LSAPI_MAX_IDLE: '60', PORT: '8000' };
  assert.equal(stayAwake(env, {}), true);
  assert.deepEqual(env, { LSAPI_PGRP_MAX_IDLE: '0', LSAPI_MAX_IDLE: '0', PORT: '8000' });
});

test('anywhere else nothing is set', () => {
  const env = {};
  assert.equal(stayAwake(env, undefined), false);
  assert.deepEqual(env, {});
});

test('the limits are lifted before the app listens', () => {
  const source = readFileSync(join(__dirname, '..', 'index.js'), 'utf8');
  const call = source.indexOf('stayAwake();');
  assert.ok(call > 0 && call < source.indexOf('app.listen('));
});
