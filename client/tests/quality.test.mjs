import assert from 'node:assert/strict';
import test from 'node:test';
import { firstLevel, guessLevel } from '../src/animations/level.js';
import { isSoftware, isWeak } from '../src/immersive/engine/chip.js';
import { createGovernor } from '../src/immersive/engine/quality.js';

const [CALM, LIGHT, MEDIUM, FULL] = [0, 1, 2, 3];

/** Runs `seconds` of frames, each as long as `cost` says for the level it is at. */
const run = (first, cost, seconds = 60, options) => {
  const seen = [first];
  const governor = createGovernor(first, (level) => seen.push(level), options);
  let now = 5000;
  const end = now + seconds * 1000;
  while (now < end && governor.level > CALM) {
    const ms = cost(governor.level);
    now += ms;
    governor.frame(ms, now);
  }
  return seen;
};

test('a fast screen keeps everything', () => assert.deepEqual(run(FULL, () => 16.7), [FULL]));

test('a device that can do more than it was thought to climbs', () => {
  assert.deepEqual(run(LIGHT, () => 16.7), [LIGHT, MEDIUM, FULL]);
  assert.deepEqual(run(LIGHT, () => 16.7, 60, { most: LIGHT }), [LIGHT]);
});

test('a slow device goes down and is asked again only twice', () => {
  const heavy = (level) => [0, 9, 14, 30][level];
  assert.deepEqual(run(FULL, heavy, 25), [FULL, MEDIUM]);
  assert.deepEqual(run(FULL, heavy, 600), [FULL, MEDIUM, FULL, MEDIUM, FULL, MEDIUM]);
});

test('what was too much on the last visit is asked again once', () => {
  const heavy = (level) => [0, 9, 30, 40][level];
  assert.deepEqual(run(LIGHT, heavy, 600, { slow: MEDIUM }), [LIGHT, MEDIUM, LIGHT]);
});

test('a very slow device is down in ten seconds, also at two frames a second', () => {
  assert.deepEqual(run(FULL, () => 60, 12), [FULL, LIGHT, CALM]);
  assert.deepEqual(run(FULL, () => 200, 14), [FULL, LIGHT, CALM]);
  assert.deepEqual(run(FULL, () => 500, 20), [FULL, LIGHT, CALM]);
});

test('thirty frames a second are still worth the engine', () => {
  assert.equal(run(LIGHT, () => 33.3, 300).at(-1), LIGHT);
});

test('a computer that was busy for a while gets its quality back', () => {
  let n = 0;
  const busy = () => ((n += 1), n < 400 ? 30 : 16.7);
  assert.equal(run(FULL, busy, 120).at(-1), FULL);
});

test('a few long frames and a hidden tab do not cost quality', () => {
  let n = 0;
  assert.deepEqual(run(FULL, () => ((n += 1), n % 4 ? 16.7 : 100)), [FULL]);
  n = 0;
  assert.deepEqual(run(FULL, () => ((n += 1), n % 1000 < 90 ? 40 : 16.7)), [FULL]);
  n = 0;
  assert.deepEqual(run(FULL, () => ((n += 1), n % 50 ? 16.7 : 700)), [FULL]);
});

test('a browser that holds 30 frames a second does not cost quality', () => {
  assert.deepEqual(run(FULL, () => 33.3), [FULL, MEDIUM, FULL]);
});

test('the first level fits what a browser says about the device', () => {
  const iphone = { cores: 4, touch: true, ratio: 3, short: 393 };
  assert.equal(guessLevel(iphone), FULL);
  assert.equal(guessLevel({ ...iphone, cores: 2 }), FULL);
  assert.equal(guessLevel({ ...iphone, ratio: 2, short: 375 }), MEDIUM);
  assert.equal(guessLevel({ ...iphone, ratio: 2, short: 820 }), FULL);
  const android = { cores: 8, memory: 8, touch: true, ratio: 2.6, short: 412 };
  assert.equal(guessLevel(android), FULL);
  assert.equal(guessLevel({ ...android, memory: 4 }), MEDIUM);
  assert.equal(guessLevel({ ...android, cores: 4, memory: 2 }), LIGHT);
  assert.equal(guessLevel({ ...android, cores: 4, memory: 0.5 }), CALM);
  const laptop = { cores: 8, memory: 8, touch: false, ratio: 1, short: 900 };
  assert.equal(guessLevel(laptop), FULL);
  assert.equal(guessLevel({ ...laptop, cores: 4 }), MEDIUM);
  assert.equal(guessLevel({ ...laptop, cores: 2 }), LIGHT);
  assert.equal(guessLevel({ ...laptop, memory: undefined }), FULL);
  assert.equal(guessLevel({ ...laptop, saves: true }), LIGHT);
});

test('the next visit starts where the last one ended, for three days', () => {
  const window = (kept) => ({
    navigator: { hardwareConcurrency: 8, deviceMemory: 8 },
    localStorage: { getItem: () => (kept === 'closed' ? assert.fail() : JSON.stringify(kept)) },
    matchMedia: () => ({ matches: false }),
    devicePixelRatio: 2,
    screen: { width: 1440, height: 900 },
  });
  const now = Date.now();
  assert.equal(firstLevel(window({ level: LIGHT, slow: MEDIUM, at: now - 1000 })).slow, MEDIUM);
  assert.equal(firstLevel(window({ level: LIGHT, at: now - 4 * 864e5 })).level, FULL);
  assert.equal(firstLevel(window({ level: 9, at: now })).level, FULL);
  assert.equal(firstLevel(window(null)).level, FULL);
  assert.equal(firstLevel(window('closed')).level, FULL);
});

test('the name of the chip says who draws', () => {
  const software = ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)', 'Apple Software Renderer'];
  const weak = ['ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11 vs_5_0)', 'Intel(R) HD Graphics, or similar', 'Adreno (TM) 506', 'Mali-T830', 'PowerVR Rogue GE8320'];
  const fine = ['Apple GPU', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro)', 'ANGLE (Intel, Intel(R) UHD Graphics 620)', 'ANGLE (Intel, Intel(R) HD Graphics 620)', 'Adreno (TM) 740', 'Mali-G57 MC2', 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650)', 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)'];
  software.forEach((name) => assert.ok(isSoftware(name), name));
  weak.forEach((name) => assert.ok(isWeak(name) && !isSoftware(name), name));
  fine.forEach((name) => assert.ok(!isWeak(name) && !isSoftware(name), name));
});
