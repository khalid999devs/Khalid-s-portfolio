import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add, bitsOf, LEAST, MOST, signed } from '../src/immersive/bits/adder.js';
import { arrive, STEPS } from '../src/immersive/agents/model.js';
import { FACE, fromText, lineOf, toText, WIDE } from '../src/immersive/bits/memory.js';
import { compare, unknownIn } from '../src/immersive/proof/check.js';
import { byGravity, byPicture, createRandom, film } from '../src/immersive/jump/model.js';

test('the adder agrees with ordinary arithmetic', () => {
  const random = createRandom(7);
  const any = () => Math.floor(random() * (MOST - LEAST + 1)) + LEAST;
  for (let i = 0; i < 20000; i += 1) {
    const [a, b, minus] = [any(), any(), random() < 0.5];
    const real = minus ? a - b : a + b;
    const got = add(bitsOf(a), bitsOf(b), minus);
    const fits = real >= LEAST && real <= MOST;
    assert.equal(got.overflow, !fits, `${a} ${b} ${minus}`);
    assert.equal(signed(got.sum), fits ? real : real + (real < 0 ? 2 ** 22 : -(2 ** 22)));
    assert.equal(got.negative, signed(got.sum) < 0);
    assert.equal(got.zero, signed(got.sum) === 0);
  }
});

test('one more than the biggest number is the smallest', () => {
  const got = add(bitsOf(MOST), 1);
  assert.equal(signed(got.sum), LEAST);
  assert.equal(got.overflow, true);
  assert.equal(got.carry, false);
});

test('code decides about the sentence', () => {
  const said = { million: 8.42, decimals: 2, source: 8240, unit: true };
  assert.deepEqual(compare(said), { word: 'Conflict', reason: 'gap', said: 8420, gap: 180 });
  assert.equal(compare({ ...said, source: 8420 }).reason, 'same');
  assert.equal(compare({ ...said, million: 8.2, decimals: 1 }).reason, 'rounded');
  assert.equal(compare({ ...said, unit: false }).word, 'Review');
});

test('an answer with something unknown is refused', () => {
  const known = ['2024', '2025', '8.42', '8420', '8.24', '8240', '180'];
  assert.equal(unknownIn('March was weak, so revenue fell.', known), 'March');
  assert.equal(unknownIn('The gap is 240 thousand dollars.', known), '240');
  assert.equal(unknownIn('The sentence has 8.42 and the source has 8.24.', known), null);
  assert.equal(unknownIn('The source says 8,240.', known), null);
});

const share = (read, { fps, noise, within }) => {
  let good = 0;
  for (let seed = 1; seed <= 600; seed += 1) {
    const height = 0.3 + 0.1 * (seed % 4);
    const { height: h, jumps } = read(film({ height, fps, noise, seed }).samples);
    if (jumps === 1 && Math.abs(h - height) <= within) good += 1;
  }
  return good / 600;
};

test('gravity stays close where counting pictures does not', () => {
  const hard = { fps: 30, noise: 0.03, within: 0.02 };
  assert.ok(share(byGravity, hard) > 0.95);
  assert.ok(share(byPicture, hard) < 0.7);
  assert.ok(share(byGravity, { fps: 30, noise: 0.02, within: 0.01 }) > 0.9);
});

test('a faster camera helps both ways, and gravity stays ahead', () => {
  const at = (read, fps) => share(read, { fps, noise: 0.02, within: 0.01 });
  assert.ok(at(byPicture, 120) > at(byPicture, 30));
  for (const fps of [30, 60, 120]) assert.ok(at(byGravity, fps) > at(byPicture, fps) + 0.2);
});

test('a drawing survives the trip through a link', () => {
  assert.equal(FACE.length, 704);
  assert.deepEqual(fromText(toText(FACE)), FACE);
  const random = createRandom(3);
  for (let i = 0; i < 200; i += 1) {
    const bits = Uint8Array.from({ length: 704 }, () => (random() < 0.5 ? 1 : 0));
    assert.deepEqual(fromText(toText(bits)), bits);
  }
});

test('anything else in a link is ignored', () => {
  for (const text of [null, '', 'abc', '<'.repeat(118), 'A'.repeat(119)]) assert.equal(fromText(text), null);
});

test('agents in a row are as good as the sum says', () => {
  assert.equal(Math.round(arrive(0.9, false) * 100), 35);
  assert.equal(Math.round(arrive(0.9, true) * 100), 90);
  const random = createRandom(5);
  for (const check of [false, true]) {
    let right = 0;
    for (let run = 0; run < 40000; run += 1) {
      let ok = true;
      for (let i = 0; i < STEPS && ok; i += 1) ok = random() < 0.9 || (check && random() < 0.9);
      if (ok) right += 1;
    }
    assert.ok(Math.abs(right / 40000 - arrive(0.9, check)) < 0.01);
  }
});

test('a quick stroke fills every square on its way', () => {
  assert.deepEqual(lineOf(0, 4), [1, 2, 3, 4]);
  assert.deepEqual(lineOf(5, 5), []);
  const cells = lineOf(3 * WIDE + 2, 9 * WIDE + 14);
  assert.equal(cells.at(-1), 9 * WIDE + 14);
  cells.reduce((from, cell) => {
    const [x, y] = [Math.abs((cell % WIDE) - (from % WIDE)), Math.abs(Math.floor(cell / WIDE) - Math.floor(from / WIDE))];
    assert.ok(x <= 1 && y <= 1);
    return cell;
  }, 3 * WIDE + 2);
});
