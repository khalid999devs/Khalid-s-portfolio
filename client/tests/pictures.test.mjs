import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { pictureName } from '../src/utils/pictureName.js';

test('a picture keeps its name between builds', () => {
  // Changing this makes every copy that is already on the server useless.
  assert.equal(pictureName('uploads/projects/21/bannerImg/a.jpeg'), '1z08opa');
  assert.match(pictureName("uploads/projects/khalid's-portfolio/ছবি.png"), /^[0-9a-z]{1,7}$/);
});

test('names of different pictures differ', () => {
  const names = new Set();
  for (let i = 0; i < 500; i += 1) names.add(pictureName(`uploads/projects/${i % 20}/sliderContents/${randomBytes(16).toString('hex')}.png`));
  assert.ok(names.size >= 499);
});
