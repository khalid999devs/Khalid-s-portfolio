import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KIND, VERTEX } from '../src/immersive/engine/shaders.js';
import { fromLink, numbersOf, piecesOf, SLOTS, sourceOf, sourceWith, toLink } from '../src/immersive/engine/source.js';
import { codeBefore } from '../src/immersive/spoken.js';

test('the code view finds every scene and its numbers', () => {
  Object.entries(KIND).forEach(([name, kind]) => {
    const pieces = piecesOf(kind);
    const text = pieces.map((p) => (typeof p === 'string' ? p : p.value.toFixed(p.digits))).join('');
    assert.ok(VERTEX.includes(text), `${name} is shown as it runs`);
    assert.match(text, new RegExp(`vec4 ${name}\\(`));
    const count = numbersOf(kind).length;
    assert.ok(count > 0 && count <= SLOTS, `${name} has ${count} numbers`);
  });
});

test('the shader of one scene has its numbers as uniforms and no other scene', () => {
  const alone = sourceOf(KIND.robot);
  assert.match(alone, /uniform vec4 uEdit\[32\]/);
  assert.match(alone, /^vec4 agents\(.*\) \{ return vec4\(0\.0\); \}$/m);
  assert.ok(alone.length < VERTEX.length * 0.7);
  Object.values(KIND).forEach((kind) => {
    const read = sourceOf(kind).match(/uEdit\[\d+\]\[\d\]/g) ?? [];
    assert.equal(read.length, numbersOf(kind).length);
  });
});

test('the shader of a page has the scenes of that page only', () => {
  const contact = sourceWith([KIND.robot, KIND.letter]);
  assert.match(contact, /^vec4 agents\(.*\) \{ return vec4\(0\.0\); \}$/m);
  assert.doesNotMatch(contact, /^vec4 (robot|letter|sky)\(.*\) \{ return vec4\(0\.0\); \}$/m);
  assert.match(contact, /uniform ivec2 uKind;/);
  const sky = sourceWith([KIND.sky]);
  assert.match(sky, /const ivec2 uKind = ivec2\(\d+\);/);
  assert.match(sky, /const float uMix = 0\.0;/);
  assert.doesNotMatch(sky, /uniform (ivec2 uKind|float uMix);/);
});

test('a changed scene survives the trip through a link', () => {
  const numbers = numbersOf(KIND.sky).map((n, i) => (i % 3 ? n : n * 1.25 - 1));
  const back = fromLink(toLink(KIND.sky, numbers));
  assert.equal(back.kind, KIND.sky);
  back.numbers.forEach((n, i) => assert.ok(Math.abs(n - numbers[i]) < 1e-4));
  assert.ok(toLink(KIND.robot, numbersOf(KIND.robot).map((n) => n * 1.1)).length < 1500);
});

test('the slider of a number is named by the code before it', () => {
  const pieces = ['// 1.5 times\nvec4 a(float u) {\n  float r = 2.0', '; // half\n  float k = sin(', { at: 0, value: 0.5, digits: 2 }, ' * u + ', { at: 1, value: 3, digits: 1 }];
  assert.equal(codeBefore(pieces, 2), 'float k = sin(');
  assert.equal(codeBefore(pieces, 4), 'float k = sin(0.50 * u +');
  Object.values(KIND).forEach((kind) => {
    const all = piecesOf(kind);
    all.forEach((piece, i) => {
      if (typeof piece === 'string') return;
      const name = codeBefore(all, i);
      assert.ok(name && name.length <= 48 && !/[;{}\n]|\/\//.test(name), name);
    });
  });
});

test('a broken code link changes nothing', () => {
  assert.equal(fromLink('#draw=abc'), null);
  assert.equal(fromLink('#code=nothing~1:2'), null);
  const odd = fromLink('#code=sky~999:1~1:Infinity~2:abc~3:1e9~-1:4~x~');
  assert.deepEqual(odd.numbers, numbersOf(KIND.sky));
});
