'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('fs');
const { join } = require('path');

// The host serves uploads by itself, with scripts/htaccess/uploads.htaccess in
// their folder. It must know the same endings as utils/mediaTypes.js.

const rules = readFileSync(join(__dirname, '../../scripts/htaccess/uploads.htaccess'), 'utf8');
const types = readFileSync(join(__dirname, '../utils/mediaTypes.js'), 'utf8');
const [refused, forever, secured] = [...rules.matchAll(/<FilesMatch "(.+)">/g)].map(([, pattern]) => new RegExp(pattern));

test('the host shows what can be uploaded and refuses what a browser or PHP would run', () => {
  const endings = [...types.matchAll(/extension: '(\w+)'/g)].map(([, ending]) => ending);
  assert.ok(endings.length >= 8);
  for (const ending of endings) {
    const name = `sliderContents_${'a1'.repeat(16)}.${ending}`;
    assert.equal(refused.test(name), false, ending);
    assert.equal(forever.test(name), true, ending);
    assert.equal(secured.test(name), ending !== 'pdf', ending);
  }
  for (const name of ['a.php', 'a.php7', 'a.phtml', 'a.html', 'a.svg', 'a.js', '.DS_Store', '.env']) assert.equal(refused.test(name), true, name);
  assert.equal(forever.test('bannerImg_my-project@1700000000000.png'), false);
});

test('uploads run nothing', () => {
  assert.match(rules, /Content-Security-Policy "default-src 'none';/);
  assert.match(rules, /X-Content-Type-Options "nosniff"/);
});
