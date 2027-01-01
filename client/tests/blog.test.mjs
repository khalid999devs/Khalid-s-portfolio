import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rewriteRules } from '../scripts/addresses.mjs';
import { isSafePostSlug } from '../scripts/catalogue.mjs';
import { toStaticHtml } from '../scripts/staticHtml.mjs';
import { asPost, asPostCard } from '../src/api/postShape.js';
import { articleOf, needsContents, wordsIn } from '../src/components/blog/body.js';
import { languageName, tokensOf } from '../src/components/blog/highlight.js';
import { headlineOf, splitInto } from '../src/components/blog/lines.js';
import { byYear, fullDate, isWide, minutesToRead, nextOf, shortDate, tagName, tagsOf, withTag } from '../src/components/blog/list.js';
import { articleTags, blogOf, breadcrumbOf, graphJson, postingOf } from '../src/components/blog/structured.js';
import { roomOf } from '../src/components/Text/fit.js';
import { postPath } from '../src/Constants/routes.js';

const post = (n, more) => ({
  slug: `post-${n}`, title: `Post ${n}`, summary: 'Short.', tags: [], minutes: 1,
  publishedAt: new Date(Date.UTC(2027, 0, 30 - n)).toISOString(), ...more,
});

test('an answer of the API becomes a post, whatever is missing', () => {
  assert.deepEqual(asPostCard({ id: 1, slug: 'a', tags: '["web"," "]', readingMinutes: 0, secret: 1 }), { id: 1, slug: 'a', tags: ['web'], minutes: 1 });
  assert.deepEqual(asPostCard({ slug: 'a', tags: null, coverSize: { width: 0, height: 5 } }), { slug: 'a', tags: [], minutes: 1 });
  assert.equal(asPost({ slug: 'a' }).body, '');
  assert.deepEqual(asPostCard({ slug: 'a', coverSize: { width: 4, height: 5, x: 1 } }).coverSize, { width: 4, height: 5 });
});

test('a post in the Upwork copy has every word but no way to reach me', () => {
  const row = {
    slug: 'a', title: 'A post', summary: 'Ask me@site.com', tags: ['web'], cover: 'uploads/posts/1/a.webp', seoDescription: 'More on khalidahammed.com',
    body: '<p>Read <a href="https://khalidahammed.com/projects">my projects</a> or <a href="https://focusbond.online">FocusBond</a>, or call 01712-345678.</p><p><a href="mailto:me@site.com">Write</a></p>',
  };
  const shown = asPost(row, { upwork: true });
  assert.equal(shown.summary, 'Ask ');
  assert.equal(shown.cover, row.cover);
  assert.doesNotMatch(JSON.stringify(shown), /khalidahammed|@|01712/);
  assert.match(shown.body, />my projects</);
  assert.match(shown.body, /href="https:\/\/focusbond\.online"/);
  assert.equal(asPost(row).body, row.body);
  assert.equal(asPostCard(row, { upwork: true }).summary, 'Ask ');
});

test('a title of any length keeps its words and breaks at the best place', () => {
  ['Six people, one timer', 'Rain', 'The AI that used every token to think', 'word '.repeat(40), 'react-native-pose-detection'].forEach((title) => {
    const { lines, wide, narrow, rows } = headlineOf(title);
    assert.equal(lines.flat().join(' '), title.trim());
    assert.ok(rows.wide >= 1 && rows.wide <= 4 && rows.narrow >= rows.wide, title);
    assert.ok(wide > 0 && narrow > 0 && Number.isFinite(wide + narrow), title);
  });
  assert.deepEqual(headlineOf('Six people, one timer').lines.map((parts) => parts.join(' ')), ['Six people,', 'one timer']);
  assert.deepEqual(headlineOf('').lines, [['']]);
  assert.deepEqual(splitInto('one two', 9), ['one', 'two']);
  const words = 'I tried to make rain with code';
  const best = Math.max(...splitInto(words, 2).map(roomOf));
  words.split(' ').forEach((_, i, all) => {
    if (!i) return;
    assert.ok(best <= Math.max(roomOf(all.slice(0, i).join(' ')), roomOf(all.slice(i).join(' '))) + 1e-9);
  });
});

test('dates are the day it was for the writer', () => {
  assert.equal(fullDate('2026-12-31T19:00:00.000Z'), '1 January 2027');
  assert.equal(shortDate('2026-12-30T14:00:00.000Z'), '30 December');
  assert.equal(fullDate(undefined), '');
  assert.equal(fullDate('nonsense'), '');
  assert.equal(minutesToRead(1), '1 minute');
  assert.equal(minutesToRead(3), '3 minutes');
});

test('the list has a part for every year and loses no post', () => {
  const posts = [post(1), post(2), post(3, { publishedAt: '2026-05-05T00:00:00Z' }), post(4, { publishedAt: '2024-05-05T00:00:00Z' })];
  assert.deepEqual(byYear(posts).map(({ year, posts: own }) => [year, own.length]), [['2027', 2], ['2026', 1], ['2024', 1]]);
  assert.deepEqual(byYear([]), []);
});

test('a filter only appears when it helps', () => {
  assert.deepEqual(tagsOf([1, 2, 3].map((n) => post(n, { tags: ['web'] }))), []);
  const many = Array.from({ length: 12 }, (_, n) => post(n, { tags: n % 2 ? ['web', 'AI'] : ['Web', n === 4 ? 'once' : 'sound'] }));
  assert.deepEqual(tagsOf(many), [['AI', 6], ['sound', 5]]);
  assert.equal(withTag(many, 'ai').length, 6);
  assert.equal(withTag(many, '').length, 12);
  assert.equal(tagName('system design'), 'System design');
  assert.equal(tagName('iOS'), 'iOS');
});

test('the next posts are older ones, and the last post leads back to the first', () => {
  const posts = [1, 2, 3, 4, 5].map((n) => post(n));
  const names = (slug, count) => nextOf(posts, slug, count).map((next) => next.slug);
  assert.deepEqual(names('post-2', 3), ['post-3', 'post-4', 'post-5']);
  assert.deepEqual(names('post-5', 3), ['post-1', 'post-2', 'post-3']);
  assert.deepEqual(names('unknown', 2), ['post-1', 'post-2']);
  assert.deepEqual(nextOf([post(1)], 'post-1', 3), []);
  assert.equal(isWide({ coverSize: { width: 1600, height: 900 } }), true);
  assert.equal(isWide({ coverSize: { width: 1080, height: 1350 } }), false);
  assert.equal(isWide({}), false);
});

test('the body is read without anything that could run', () => {
  const { blocks, pictures } = articleOf(
    '<p onclick="alert(1)">Hi <a href="https://a.example">there</a></p><script>alert(2)</script>' +
      '<figure><img src="https://evil.example/x.png" onerror="alert(3)"></figure><img src="uploads/posts/../../secret.png">' +
      '<figure><img src="uploads/posts/1/postPicture_a.png" alt="A &quot;b&quot;" width="10" height="20"><figcaption>Say <em>what</em></figcaption></figure>'
  );
  assert.doesNotMatch(JSON.stringify(blocks), /onclick|onerror|alert|evil|secret/);
  assert.deepEqual(pictures, [{ url: 'uploads/posts/1/postPicture_a.png', alt: 'A "b"', width: 10, height: 20, caption: 'Say what' }]);
  assert.deepEqual(blocks.map(({ tag }) => tag), ['p', 'figure']);
  [undefined, null, '', '   '].forEach((nothing) => assert.deepEqual(articleOf(nothing).blocks, []));
});

test('code keeps every space and headings can be opened by their address', () => {
  const { blocks, headings } = articleOf(
    '<h2>The code</h2><pre><code class="language-ts">if (a &lt; b) {\n  go();\n}</code></pre><h2>The code!</h2><h2>ছবি</h2><h3>Small</h3><hr><p></p>'
  );
  assert.deepEqual(headings.map(({ id }) => id), ['thecode', 'thecodeb', 'part']);
  assert.deepEqual(blocks[1], { tag: 'pre', children: [], text: 'if (a < b) {\n  go();\n}', language: 'ts' });
  assert.deepEqual(blocks.map(({ tag }) => tag), ['h2', 'pre', 'h2', 'h2', 'h3', 'hr']);
  assert.equal(needsContents({ minutes: 6 }, headings), true);
  assert.equal(needsContents({ minutes: 2 }, headings), false);
});

test('every block of the editor reaches the page', () => {
  const picture = (name) => `<figure><img src="uploads/posts/1/${name}.png" alt=""><figcaption>${name}</figcaption></figure>`;
  const { blocks, pictures } = articleOf(
    '<ul data-kind="todo"><li data-done="true">a</li><li data-done="false">b</li></ul>' +
      '<pre data-file="a.js" data-lines="2,4-6"><code>x</code></pre>' +
      `<aside data-kind="tip"><p>c</p>${picture('d')}</aside>` +
      '<details><summary>e</summary><p>f</p></details>' +
      '<table><tr><th>g</th><th></th></tr><tr><td>h<br>i</td><td>j</td></tr></table>' +
      `<section data-kind="pictures">${picture('k')}${picture('l')}</section>` +
      '<figure data-video="dQw4w9WgXcQ"><figcaption>m</figcaption></figure>' +
      '<p data-kind="button"><a href="https://a.example">n</a></p>' +
      picture('o').replace('<figure', '<figure data-size="wide"')
  );
  assert.deepEqual(blocks.map(({ tag }) => tag), ['ul', 'pre', 'aside', 'details', 'table', 'pictures', 'video', 'button', 'figure']);
  assert.deepEqual(blocks[0].children.map(({ done }) => done), [true, false]);
  assert.deepEqual(blocks[1].marks, [[2, 2], [4, 6]]);
  assert.equal(blocks[4].head, true);
  assert.equal(blocks[8].wide, true);
  // One line of pictures for the viewer, wherever they stand.
  assert.deepEqual(pictures.map(({ caption }) => caption), ['d', 'k', 'l', 'o']);
  assert.equal(blocks.map(wordsIn).join(' ').replace(/\s+/g, ''), 'abxcdefghijklmno');
});

test('a video that is not one is not shown, and nothing asks for it', () => {
  assert.deepEqual(articleOf('<figure data-video="javascript:a"></figure><iframe src="https://evil.example"></iframe>').blocks, []);
});

test('an empty cell keeps its place without JavaScript', () => {
  assert.match(toStaticHtml('<table><tbody><tr><td></td><td>a</td></tr></tbody></table>'), /<td><\/td>\s*<td>a<\/td>/);
});

test('colours change no letter of the code', () => {
  const samples = [
    ['js', "const a = 'it\\'s'; // don't\n/* open", ['keyword', 'string', 'comment']],
    ['python', '# say "hi"\ndef f(x):\n    """doc"""\n    return 0x1F', ['comment', 'keyword', 'name', 'string', 'number']],
    ['html', '<a href="x">if</a><!-- c -->', ['keyword', 'string', 'comment']],
    ['diff', '- old\n+ new\n', ['removed', 'added']],
    ['', 'just "words" 1', ['']],
    ['js', '`never closed ${a}', ['string']],
  ];
  samples.forEach(([language, code, kinds]) => {
    const tokens = tokensOf(code, language);
    assert.equal(tokens.map(({ text }) => text).join(''), code);
    kinds.forEach((kind) => assert.ok(tokens.some((token) => token.kind === kind), `${language} ${kind}`));
  });
  assert.equal(languageName('ts'), 'TypeScript');
  assert.equal(languageName(''), '');
  const started = performance.now();
  tokensOf(`${'"\\'.repeat(20000)}${'`'.repeat(20000)}`, 'js');
  assert.ok(performance.now() - started < 500);
});

test('search engines read one posting, and no text can leave its script', () => {
  const full = post(1, {
    title: '</script><b>', body: '<p>One two</p>', tags: ['web'], cover: 'uploads/posts/1/a.png',
    coverSize: { width: 4, height: 5 }, updatedAt: '2027-02-01T00:00:00Z',
  });
  const posting = postingOf(full, { image: 'https://api.example/a.png' });
  assert.equal(posting['@type'], 'BlogPosting');
  assert.equal(posting.datePublished, full.publishedAt);
  assert.equal(posting.dateModified, full.updatedAt);
  assert.equal(posting.wordCount, 2);
  assert.deepEqual(posting.image, { '@type': 'ImageObject', url: 'https://api.example/a.png', width: 4, height: 5 });
  assert.equal(postingOf(post(1), { image: 'x' }).image, 'x');
  assert.doesNotMatch(graphJson([posting]), /<\/script/);
  assert.equal(blogOf([full]).blogPost[0].url, `https://khalidahammed.com${postPath(full)}`);
  assert.deepEqual(breadcrumbOf([{ name: 'Blog', path: '/blog' }]).itemListElement.map(({ position }) => position), [1, 2]);
  assert.ok(articleTags(full).some(([, name]) => name === 'article:published_time'));
  assert.ok(articleTags({ tags: [] }).every(([, , content]) => content));
});

test('only an address that can be a file name gets a page', () => {
  ['six-people-one-timer', '61-seconds', 'বৃষ্টি'].forEach((slug) => assert.ok(isSafePostSlug(slug), slug));
  ['', '..', 'a/b', 'a.html', 'a b', '-a', 'a?b', undefined].forEach((slug) => assert.ok(!isSafePostSlug(slug), String(slug)));
});

test('a post that is newer than the build reaches the app', () => {
  const given = { routes: ['/blog'], projects: [{ id: 1, value: 'a' }], origin: 'https://example.com' };
  const rules = rewriteRules({ ...given, posts: true });
  const pattern = new RegExp(/RewriteRule (\^blog\S+) \/index\.html \[L\]/.exec(rules)[1]);
  assert.match('blog/new-post', pattern);
  ['blog/a/b', 'blog/', 'blog', 'blog/x.php', 'other/new-post'].forEach((path) => assert.doesNotMatch(path, pattern));
  assert.doesNotMatch(rewriteRules(given), /pages\/blog/);
});

test('a static page keeps the date and the lines of code', () => {
  const html = toStaticHtml(
    '<main><p><time dateTime="2027-01-01">1 January</time> <span>2 minutes</span></p><p>It is <time>1:00</time></p><pre class="a"><code>if (a) {\n  <span>go</span>();\n}</code></pre></main>'
  );
  assert.match(html, /<time datetime="2027-01-01">1 January<\/time>/);
  assert.doesNotMatch(html, /1:00/);
  assert.match(html, /<pre>if \(a\) \{&#10;(?:&#32;| ){2}go\(\);&#10;\}<\/pre>/);
});
