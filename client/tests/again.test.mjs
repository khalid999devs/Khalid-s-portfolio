import assert from 'node:assert/strict';
import test from 'node:test';
import { AGAIN_MS, createRetry, LATER_MS } from '../src/utils/again.js';

const world = (context, onLine = true) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const state = { onLine };
  const heard = new Set();
  Object.defineProperty(globalThis, 'navigator', { value: state, configurable: true });
  Object.assign(globalThis, { addEventListener: (_, run) => heard.add(run), removeEventListener: (_, run) => heard.delete(run) });
  return {
    wait: (ms) => context.mock.timers.tick(ms),
    comesBack() {
      state.onLine = true;
      [...heard].forEach((run) => run());
    },
    heard,
  };
};

test('it asks again sooner at first, then every so often, and never gives up', (context) => {
  const { wait } = world(context);
  const calls = { again: 0, tired: 0 };
  const retry = createRetry(() => {
    calls.again += 1;
    retry.failed();
  }, () => { calls.tired += 1; });
  retry.failed();
  AGAIN_MS.forEach((ms, i) => {
    assert.equal(calls.tired, 0);
    wait(ms);
    assert.equal(calls.again, i + 1);
  });
  wait(LATER_MS);
  wait(LATER_MS);
  assert.deepEqual(calls, { again: AGAIN_MS.length + 2, tired: 1 });
});

test('without internet it waits, and asks at once when it is back', (context) => {
  const { wait, comesBack, heard } = world(context, false);
  let asked = 0;
  const retry = createRetry(() => { asked += 1; });
  retry.failed();
  wait(10 * LATER_MS);
  assert.equal(asked, 0);
  comesBack();
  assert.equal(asked, 1);
  assert.equal(heard.size, 0);
});

test('what was stopped stays quiet', (context) => {
  const { wait, comesBack } = world(context);
  let asked = 0;
  const retry = createRetry(() => { asked += 1; });
  retry.failed();
  retry.stop();
  wait(LATER_MS);
  comesBack();
  assert.equal(asked, 0);
});
