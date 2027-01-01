import assert from 'node:assert/strict';
import test from 'node:test';
import { connection, LATE_MS, onConnection, waitFor } from '../src/utils/connection.js';

const withTimers = (context) => context.mock.timers.enable({ apis: ['setTimeout'] });
const withInternet = (onLine) => {
  const state = { onLine };
  Object.defineProperty(globalThis, 'navigator', { value: state, configurable: true });
  Object.assign(globalThis, { addEventListener() {}, removeEventListener() {} });
  return state;
};

test('the internet is slow only when something took long, and no longer than that', (context) => {
  withTimers(context);
  withInternet(true);
  const told = [];
  const stop = onConnection(() => told.push(connection()));
  const [one, two] = [waitFor(), waitFor()];
  context.mock.timers.tick(LATE_MS - 1);
  assert.equal(connection(), '');
  context.mock.timers.tick(1);
  assert.equal(connection(), 'slow');
  one();
  assert.equal(connection(), 'slow');
  two();
  assert.equal(connection(), '');
  assert.equal(told.at(-1), '');
  stop();
});

test('what came in time is never called slow', (context) => {
  withTimers(context);
  withInternet(true);
  waitFor()();
  context.mock.timers.tick(10 * LATE_MS);
  assert.equal(connection(), '');
});

test('without internet it says so first', (context) => {
  withTimers(context);
  const state = withInternet(false);
  const came = waitFor();
  context.mock.timers.tick(LATE_MS);
  assert.equal(connection(), 'offline');
  state.onLine = true;
  assert.equal(connection(), 'slow');
  came();
});
