'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = require('fs');
const { tmpdir } = require('os');
const { join } = require('path');

const scratch = mkdtempSync(join(tmpdir(), 'post-body-'));
process.env.UPLOADS_DIR = join(scratch, 'uploads');

const { cleanPostBody, excerpt, openingText } = require('../utils/postBody');
const { escapeXml } = require('../utils/postFeed');

test.after(() => rmSync(scratch, { recursive: true, force: true }));

const HEX = 'a'.repeat(32);
const PICTURE = `uploads/posts/3/postPicture_${HEX}.png`;

const clean = async (html) => (await cleanPostBody(html)).html;
const each = async (cases) => {
  for (const [input, expected] of cases) assert.equal(await clean(input), expected, input);
};

test('what the editor writes comes back unchanged', async () => {
  for (const html of [
    '<p>One <strong>two</strong> <em>three</em> <u>four</u> <s>five</s> <code>six</code></p>',
    '<h2>Part</h2><p>a<br>b</p><h3>Smaller</h3><hr><p>c</p>',
    '<p><a href="https://example.com/a?b=1&amp;c=2">link</a> <a href="mailto:me@example.com">mail</a></p>',
    '<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul><ol><li>d</li></ol>',
    '<blockquote><p>a</p><p>b</p></blockquote>',
    '<pre><code class="language-js">const a = 1 &lt; 2;\n\n  b();</code></pre>',
    '<pre><code>plain</code></pre>',
    `<figure><img src="${PICTURE}" alt="A &quot;graph&quot;"><figcaption>By <a href="https://example.com">me</a></figcaption></figure>`,
  ]) {
    assert.equal(await clean(html), html);
  }
});

test('every block of the editor comes back unchanged', async () => {
  const picture = `<img src="${PICTURE}" alt="">`;
  for (const html of [
    '<ul data-kind="todo"><li data-done="true">a</li><li data-done="false">b</li></ul>',
    '<pre data-file="src/a b.js" data-lines="2,4-6"><code class="language-js">a\nb</code></pre>',
    '<aside data-kind="warning"><p>a</p><ul><li>b</li></ul></aside>',
    '<table><tr><th>a</th><th>b</th></tr><tr><td>c<br>d</td><td></td></tr></table>',
    `<figure data-size="wide">${picture}</figure>`,
    `<section data-kind="pictures"><figure>${picture}<figcaption>a</figcaption></figure><figure>${picture}</figure></section>`,
    '<figure data-video="dQw4w9WgXcQ"><figcaption>a</figcaption></figure>',
    '<figure data-video="dQw4w9WgXcQ"></figure>',
    '<p data-kind="button"><a href="https://example.com/a?b=1&amp;c">Try it</a></p>',
    '<details><summary>More</summary><p>a</p><pre><code>b</code></pre></details>',
  ]) {
    assert.equal(await clean(html), html);
  }
});

test('what a block says about itself is taken only from a fixed list', async () => {
  await each([
    ['<aside data-kind="x" onclick="a()">a</aside>', '<p>a</p>'],
    ['<aside data-kind="tip"><h2>a</h2><p>b</p></aside>', '<aside data-kind="tip"><p>b</p></aside><h2>a</h2>'],
    ['<aside data-kind="tip"></aside><details></details><table><tr><td> </td></tr></table>', ''],
    ['<figure data-video="../../evil?x"><figcaption>a</figcaption></figure>', ''],
    ['<figure data-video="dQw4w9WgXcQ&quot;><script>"></figure>', ''],
    ['<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>', ''],
    ['<pre data-lines="1; x" data-file="&quot;><img src=x onerror=a()>"><code>a</code></pre>', '<pre data-file="&quot;&gt;&lt;img src=x onerror=a()&gt;"><code>a</code></pre>'],
    ['<pre data-lines=" 1 , 3 - 4 "><code>a</code></pre>', '<pre data-lines="1,3-4"><code>a</code></pre>'],
    ['<p data-kind="button"><a href="javascript:a()">a</a></p>', '<p>a</p>'],
    ['<p data-kind="button" class="x">a</p>', '<p>a</p>'],
    ['<ul data-kind="todo"><li data-done="maybe">a</li></ul>', '<ul data-kind="todo"><li data-done="false">a</li></ul>'],
    ['<ul><li data-done="true">a</li></ul>', '<ul><li>a</li></ul>'],
    ['<details open><summary><b>a</b> b</summary></details>', '<details><summary>a b</summary></details>'],
    [`<section data-kind="pictures"><figure><img src="${PICTURE}" alt=""></figure></section>`, `<figure><img src="${PICTURE}" alt=""></figure>`],
  ]);
});

test('any table becomes an even one, and its words and pictures stay', async () => {
  await each([
    [
      '<table style="width:9px"><caption>x</caption><colgroup><col></colgroup><thead><tr><th colspan="2">a</th></tr></thead><tbody><tr><td><p>b</p><p>c</p></td><td><ul><li>d</li></ul></td></tr></tbody></table>',
      '<p>x</p><table><tr><th>a</th><th></th></tr><tr><td>b<br>c</td><td>d</td></tr></table>',
    ],
    [`<table><tr><td>a<img src="${PICTURE}"></td></tr></table>`, `<table><tr><td>a</td></tr></table><figure><img src="${PICTURE}" alt=""></figure>`],
    ['<table><tr><td>a<table><tr><td>b</td></tr></table></td></tr></table>', '<table><tr><td>a<br>b</td></tr></table>'],
  ]);
  const wide = await clean(`<table><tr>${'<td>a</td>'.repeat(3000)}</tr>${'<tr><td>b</td></tr>'.repeat(3000)}</table>`);
  assert.equal(wide.match(/<tr>/g).length, 3001);
  assert.equal(wide.match(/<td>/g).length, 3001 * 12);
});

test('nothing that runs gets through', async () => {
  await each([
    ['<p>a</p><script>alert(1)</script>', '<p>a</p>'],
    ['<p onclick="alert(1)" style="position:fixed" id="x" class="y">a</p>', '<p>a</p>'],
    ['<p><a href="javascript:alert(1)">a</a></p>', '<p>a</p>'],
    ['<p><a href=" JaVaScRiPt:alert(1)">a</a></p>', '<p>a</p>'],
    ['<p><a href="java&#10;script:alert(1)">a</a></p>', '<p>a</p>'],
    ['<p><a href="data:text/html,<script>alert(1)</script>">a</a></p>', '<p>a</p>'],
    ['<p><a href="//example.com">a</a> <a href="/admin">b</a></p>', '<p>a b</p>'],
    ['<p><a href="https://example.com" target="_blank" onmouseover="x()">a</a></p>', '<p><a href="https://example.com">a</a></p>'],
    ['<iframe src="https://example.com">x</iframe><svg onload="alert(1)"><p>x</p></svg><p>a</p>', '<p>a</p>'],
    ['<math><mtext><img src=x onerror=alert(1)></mtext></math>', ''],
    ['<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
    ['<pre><code class="language-js x&quot; onclick=&quot;y">a</code></pre>', '<pre><code class="language-js">a</code></pre>'],
    ['<pre><code class="hljs evil">a</code></pre>', '<pre><code>a</code></pre>'],
    ['<<p>script>alert(1)<</p>/script>', '<p>&lt;</p><p>script&gt;alert(1)&lt;</p><p>/script&gt;</p>'],
  ]);
});

test('a picture may only come from the uploads of a post', async () => {
  const figure = `<figure><img src="${PICTURE}" alt=""></figure>`;
  await each([
    [`<img src="${PICTURE}">`, figure],
    [`<img src="/${PICTURE}" onerror="alert(1)" srcset="https://example.com/x.png 2x">`, figure],
    [`<figure><img src="https://example.com/${PICTURE}"><figcaption>c</figcaption></figure>`, ''],
    [`<img src="//example.com/${PICTURE}">`, ''],
    ['<img src="data:image/png;base64,AAAA">', ''],
    ['<img src="uploads/projects/3/bannerImg/a.png">', ''],
    [`<img src="uploads/posts/3/../4/postPicture_${HEX}.png">`, ''],
    [`<img src="uploads/posts/3/postPicture_${HEX}.svg">`, ''],
    [`<img src="uploads/posts/3/postCover_${HEX}.png">`, ''],
    [`<img src="${PICTURE}?x=1">`, ''],
  ]);
});

test('a picture always stands alone in its figure', async () => {
  const figure = `<figure><img src="${PICTURE}" alt=""></figure>`;
  await each([
    [`<p>a <img src="${PICTURE}"> b</p>`, `<p>a</p>${figure}<p>b</p>`],
    [`<h2>a<img src="${PICTURE}"></h2>`, `<h2>a</h2>${figure}`],
    [`<p><a href="https://example.com"><img src="${PICTURE}"></a></p>`, figure],
    [
      `<figure><img src="${PICTURE}"><img src="${PICTURE}"><figcaption>c</figcaption></figure>`,
      `${figure}<figure><img src="${PICTURE}" alt=""><figcaption>c</figcaption></figure>`,
    ],
  ]);
});

test('the size of a picture is read from the file, not from the request', async () => {
  const png = Buffer.alloc(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
  png.write('IHDR', 12, 'ascii');
  png.writeUInt32BE(640, 16);
  png.writeUInt32BE(480, 20);
  mkdirSync(join(scratch, 'uploads', 'posts', '3'), { recursive: true });
  const stored = `uploads/posts/3/postPicture_${'b'.repeat(32)}.png`;
  writeFileSync(join(scratch, stored), png);

  assert.equal(
    await clean(`<img src="${stored}" width="1" height="99999">`),
    `<figure><img src="${stored}" alt="" width="640" height="480"></figure>`
  );
});

test('other markup becomes the nearest thing a post can hold', async () => {
  await each([
    ['<h1>a</h1><h5>b</h5><b>c</b> <i>d</i> <del>e</del>', '<h2>a</h2><h3>b</h3><p><strong>c</strong> <em>d</em> <s>e</s></p>'],
    ['<div>a</div><div>b</div>', '<p>a</p><p>b</p>'],
    ['plain text', '<p>plain text</p>'],
    ['<p></p><p>a</p><p><br></p><p>&nbsp;</p>', '<p>a</p>'],
    ['<ul><li><p>a</p></li><li><p></p></li></ul>', '<ul><li>a</li></ul>'],
    ['<ul><li><p>a</p><p>b</p></li></ul>', '<ul><li><p>a</p><p>b</p></li></ul>'],
    ['<pre>a <b>b</b></pre>', '<pre><code>a b</code></pre>'],
  ]);
  for (const nothing of [undefined, null, '', '<p></p>']) assert.equal(await clean(nothing), '');
});

test('cleaning twice changes nothing more', async () => {
  const messy = `<div><p>a<h2>b<img src="${PICTURE}"></h2><ul>x<li>y<ol><li>z</ol></ul><blockquote>q<hr></blockquote></div>`;
  const once = await clean(messy);
  assert.equal(await clean(once), once);
});

// Ends by itself in well under a second. The limit is for a pattern gone slow.
test('very deep and very long input comes to an end', { timeout: 20000 }, async () => {
  assert.equal(await clean('<blockquote>'.repeat(30000)), '');
  assert.equal((await clean('<p>word </p>'.repeat(20000))).length, 20000 * '<p>word</p>'.length);
  assert.equal(await clean('<'.repeat(50000)), `<p>${'&lt;'.repeat(50000)}</p>`);
});

test('the reading time counts words, at 220 a minute', async () => {
  const minutes = async (words) => (await cleanPostBody(`<p>${'word '.repeat(words)}</p>`)).minutes;
  assert.equal(await minutes(0), 0);
  assert.equal(await minutes(1), 1);
  assert.equal(await minutes(220), 1);
  assert.equal(await minutes(221), 2);
  assert.equal((await cleanPostBody("<p>don't</p><p>আমার সোনার বাংলা</p><p>— …</p>")).minutes, 1);
});

test('an excerpt ends with a whole word', () => {
  assert.equal(excerpt('short'), 'short');
  assert.equal(excerpt('one two three', 9), 'one two…');
});

test('a summary is made of paragraphs, not of headings, lists and code', () => {
  assert.equal(
    openingText('<h2>Head</h2><p>One &amp; <strong>two</strong>.</p><pre><code>x = 1</code></pre><ul><li>item</li></ul><p>Three.</p>'),
    'One & two. Three.'
  );
  assert.equal(openingText('<ul><li>only a list</li></ul>'), 'only a list');
});

test('XML is escaped, and characters it cannot hold are left out', () => {
  assert.equal(escapeXml('a & <b> "c" \'d\''), 'a &amp; &lt;b&gt; &quot;c&quot; &apos;d&apos;');
  assert.equal(escapeXml('a\u0000\u0008b\uFFFFc\uD800d 📄'), 'abcd 📄');
  assert.equal(escapeXml(null), '');
});

test('control characters are taken out, the joiners of a script stay', async () => {
  const { html } = await cleanPostBody('<p>a\u0000b\u0007c \u0995\u09cd\u200d\u09af</p><pre><code>x\ty\nz\u001b[31m</code></pre>');
  assert.equal(html, '<p>abc \u0995\u09cd\u200d\u09af</p><pre><code>x\ty\nz[31m</code></pre>');
});

test('a long run of blanks costs no time', async () => {
  const blanks = ' \t'.repeat(15000);
  const from = performance.now();
  assert.match(await clean(`<p>a${blanks}b${blanks}<br> <br></p>`), /b<\/p>$/);
  assert.ok(performance.now() - from < 400);
});

test('no cut leaves half an emoji', async () => {
  assert.equal(excerpt(`${'a'.repeat(178)}🚀🚀`), `${'a'.repeat(178)}…`);
  const html = await clean(`<img src="${PICTURE}" alt="${'a'.repeat(319)}🚀">`);
  assert.match(html, /a{319}"/);
  assert.doesNotMatch(html, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
});
