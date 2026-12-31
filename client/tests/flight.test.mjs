import assert from 'node:assert/strict';
import test from 'node:test';
import { createFlightFinder } from '../src/immersive/jump/flight.js';
import { createRandom, flightOf, G } from '../src/immersive/jump/model.js';

const RATE = 60;

/** What a phone in the hand feels while its owner jumps `height` metres. */
const feel = (height, { seed = 1, shake = 0.6, push = 2, hit = 3 } = {}) => {
  const random = createRandom(seed);
  const flight = flightOf(height);
  const out = [];
  for (let t = 0; t < 2.6; t += 1 / RATE) {
    let g = 1;
    if (t > 0.7 && t < 1) g = push;
    if (t >= 1 && t < 1 + flight) g = 0;
    if (t >= 1 + flight && t < 1.12 + flight) g = hit;
    out.push([t + random() * 0.002, Math.abs(g * G + (random() - 0.5) * 2 * shake)]);
  }
  return out;
};
const read = (samples) => {
  const found = [];
  const feed = createFlightFinder((height) => found.push(height));
  samples.forEach(([t, force]) => feed(t, force));
  return found;
};

test('a jump with the phone is measured within three centimetres', () => {
  for (const height of [0.1, 0.2, 0.35, 0.5, 0.65])
    for (let seed = 1; seed <= 20; seed += 1) {
      const found = read(feel(height, { seed }));
      assert.equal(found.length, 1, `${height} m, seed ${seed}`);
      assert.ok(Math.abs(found[0] - height) < 0.03, `${height} m read as ${found[0]}`);
    }
});

test('an arm that moves in the air does not cut the jump in two', () => {
  const samples = feel(0.35).map(([t, force]) => [t, t > 1.2 && t < 1.23 ? 0.6 * G : force]);
  const [height] = read(samples);
  assert.ok(Math.abs(height - 0.35) < 0.03, `read as ${height}`);
});

test('standing, walking and shaking the phone are not jumps', () => {
  assert.deepEqual(read(feel(0.35).map(([t]) => [t, G])), []);
  assert.deepEqual(read(feel(0.35).map(([t]) => [t, G * (1 + 0.35 * Math.sin(t * 12))])), []);
  assert.deepEqual(read(feel(0.35).map(([t]) => [t, G * Math.abs(1 + 1.8 * Math.sin(t * 30))])), []);
});

test('a thrown phone is told apart', () => {
  assert.deepEqual(read(feel(1.4)), [null]);
});
