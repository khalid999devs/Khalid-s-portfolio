import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hashesIn, policyRules, refusedIn } from '../scripts/csp.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const templates = ['web', 'upwork'].map((name) => readFileSync(here(`../../scripts/htaccess/${name}.htaccess`), 'utf8'));

const INDEX = `<!DOCTYPE html><head><link rel="preconnect" href="https://api.site.test" crossorigin="use-credentials" />
<script>boot('a > b')</script><script type="module" crossorigin src="/assets/index-1.js"></script></head>
<body><div id="root"></div><script>galaxy()</script></body>`;
const DATA = '<script type="application/ld+json">{"a":"<b onclick=1>"}</script><script id="post-data" type="application/json">{}</script>';

test('only the scripts of index.html are allowed, by their own hash', () => {
  // echo -n "galaxy()" | openssl dgst -sha256 -binary | base64
  assert.deepEqual(hashesIn(INDEX), ["'sha256-+xZ1Vv+F0+OPoyzEOK1p9p21OJ0avyUxK6qfb8XDZLo='", "'sha256-PpSVDqcpEP4NZ4I1/zfoIr7H66hcgycPqCbpiEjIbaY='"]);
  assert.deepEqual(refusedIn(INDEX.replace('</head>', `${DATA}</head>`), hashesIn(INDEX)), []);
});

test('what a browser would refuse is found before it is released', () => {
  const allowed = hashesIn(INDEX);
  const found = (addition) => refusedIn(INDEX.replace('</body>', `${addition}</body>`), allowed).length;
  for (const bad of [
    '<script>alert(1)</script>',
    '<script type="module">import "/a.js"</script>',
    '<script type="text/javascript" defer>more()</script>',
    '<script src="https://cdn.test/a.js"></script>',
    '<script src="//cdn.test/a.js"></script>',
    '<img src="/a.png" alt="a > b" onerror="go()">',
    "<link rel='stylesheet' href='/a.css' onload=\"this.media='all'\">",
    '<a href=" javascript:go()">go</a>',
  ]) {
    assert.equal(found(bad), 1, bad);
  }
  for (const fine of [DATA, '<p>Turn it on = go</p>', '<p title="x onclick=1">y</p>', '<!-- <a onclick="x"> -->', '<script async src="/a.js"></script>', '<style>a > b {}</style>']) {
    assert.equal(found(fine), 0, fine);
  }
});

test('the panel may fetch a pasted picture, a public page may not', () => {
  const [open, admin] = policyRules(INDEX).match(/Content-Security-Policy "[^"]+"/g);
  assert.match(open, /connect-src 'self' https:\/\/api\.site\.test;/);
  assert.match(admin, /connect-src 'self' https:\/\/api\.site\.test https:;/);
  for (const policy of [open, admin]) {
    const scripts = /script-src ([^;]+)/.exec(policy)[1];
    assert.equal(scripts, `'self' ${hashesIn(INDEX).join(' ')}`);
    assert.match(policy, /object-src 'none'; base-uri 'none'/);
  }
  // One page, one policy.
  const patterns = [...policyRules(INDEX).matchAll(/<FilesMatch "([^"]+)">/g)].map(([, pattern]) => new RegExp(pattern));
  for (const name of ['home.html', 'admin.html', 'my-admin.html', 'a@3.html', 'index.html']) {
    assert.equal(patterns.filter((pattern) => pattern.test(name)).length, 1, name);
  }
});

test('the step writes the policy once, and refuses one that no longer fits', () => {
  const folder = mkdtempSync(join(tmpdir(), 'csp-'));
  const run = () => spawnSync(process.execPath, [here('../scripts/csp.mjs'), folder], { encoding: 'utf8' });
  try {
    for (const template of templates) {
      mkdirSync(join(folder, 'pages'), { recursive: true });
      writeFileSync(join(folder, 'index.html'), INDEX);
      writeFileSync(join(folder, 'pages/home.html'), INDEX);
      writeFileSync(join(folder, '.htaccess'), template);

      assert.match(run().stdout, /2 page\(s\) checked, written/);
      assert.equal(readFileSync(join(folder, '.htaccess'), 'utf8').split('Content-Security-Policy "').length, 3);
      assert.match(run().stdout, /fits/);

      writeFileSync(join(folder, 'pages/home.html'), INDEX.replace('galaxy()', 'galaxy(2)'));
      assert.equal(run().status, 1);
      writeFileSync(join(folder, 'index.html'), INDEX.replace('galaxy()', 'galaxy(2)'));
      writeFileSync(join(folder, 'pages/home.html'), INDEX.replace('galaxy()', 'galaxy(2)'));
      const stale = run();
      assert.equal(stale.status, 1);
      assert.match(stale.stderr, /another build/);
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('both sites say what a browser may not do with them', () => {
  for (const template of templates) {
    assert.match(template, /Header set Strict-Transport-Security "max-age=31536000"/);
    assert.match(template, /Header set Permissions-Policy "[^"]*camera=\(\)[^"]*geolocation=\(\)/);
    // The phone jump, YouTube and the share buttons need these.
    assert.doesNotMatch(template, /(?:accelerometer|gyroscope|autoplay|fullscreen|web-share|clipboard-write)=/);
  }
});

test('nothing in the app or the shell writes a handler into a tag', () => {
  for (const file of ['../vite.config.js', '../index.html', '../boot/shell.html']) {
    assert.doesNotMatch(readFileSync(here(file), 'utf8'), /\son(?:load|error|click)\s*=\s*["']/, file);
  }
});
