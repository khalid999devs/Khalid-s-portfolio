import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mock, test } from 'node:test';
import { createCopies, essence } from '../src/components/Admin/Blog/copies.js';
import { languageKey } from '../src/components/Admin/Blog/languages.js';
import { linesFrom, toggleLines } from '../src/components/Admin/Blog/lines.js';
import { linkFrom } from '../src/components/Admin/Blog/links.js';
import { looksLikeMarkdown, markdownToHtml } from '../src/components/Admin/Blog/markdown.js';
import { shownPosts, tagCounts } from '../src/components/Admin/Blog/postList.js';
import { createPostSession, tidy } from '../src/components/Admin/Blog/session.js';
import { slugify } from '../src/components/Admin/Blog/slug.js';
import { fromField, stateOf, toField } from '../src/components/Admin/Blog/when.js';
import { videoFrom } from '../src/components/Admin/Blog/youtube.js';

const serverSlug = createRequire(import.meta.url)('../../server/utils/slugify.js');

test('the address shown is the one the server makes', () => {
  const titles = ['Counting jumps', '  Crème brûlée & “co” ', "Don't stop", 'C++ / C#', '---', '', 'বাংলা', 'x'.repeat(140), 'long word '.repeat(20)];
  for (const title of titles) assert.equal(slugify(title), serverSlug(title));
  assert.equal(slugify("Don't stop: Crème"), 'dont-stop-creme');
});

test('a typed link becomes a full one, and only a safe one', () => {
  assert.equal(linkFrom(' example.com/a '), 'https://example.com/a');
  assert.equal(linkFrom('http://example.com'), 'http://example.com');
  assert.equal(linkFrom('me@example.com'), 'mailto:me@example.com');
  for (const typed of ['', 'two words', 'word', 'javascript:alert(1)', 'data:text/html,x', '//']) {
    assert.equal(linkFrom(typed), null, typed);
  }
});

test('markdown is told from plain words', () => {
  for (const text of ['# Title', 'a\n\n- one\n- two', '```js\nx\n```', 'See [this](https://example.com) **now**']) {
    assert.ok(looksLikeMarkdown(text), text);
  }
  for (const text of ['Plain words.', 'Two\n\nparagraphs', '2 * 3 * 4', 'a_b_c', '']) assert.ok(!looksLikeMarkdown(text), text);
});

test('markdown becomes the marks of the editor, and never tags of its own', () => {
  const html = markdownToHtml('# One\n\nA **b** and `c<d`.\n\n- x\n- y\n\n```ts\nif (a < b) {}\n```');
  assert.match(html, /<h2>One<\/h2>/);
  assert.match(html, /<strong>b<\/strong>/);
  assert.match(html, /<code>c&lt;d<\/code>/);
  assert.match(html, /<li>.*x.*<\/li>/s);
  assert.match(html, /<pre><code class="language-typescript">if \(a &lt; b\) \{\}<\/code><\/pre>/);
  const bad = markdownToHtml('<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1)) **b**\n\n```"><script>\nx\n```');
  assert.doesNotMatch(bad, /<img|<script|href="javascript/i);
});

test('markdown tables, lists to tick and boxes become blocks', () => {
  const table = '| Tool | Used |\n| --- | :---: |\n| `a \\| b` | **yes** |\n| only one |';
  assert.ok(looksLikeMarkdown(table));
  assert.equal(
    markdownToHtml(table),
    '<table><tr><th>Tool</th><th>Used</th></tr><tr><td><code>a | b</code></td><td><strong>yes</strong></td></tr><tr><td>only one</td><td></td></tr></table>'
  );
  assert.equal(
    markdownToHtml('- [x] done\n- [ ] open'),
    '<ul data-kind="todo"><li data-done="true"><p>done</p></li><li data-done="false"><p>open</p></li></ul>'
  );
  assert.equal(markdownToHtml('> [!CAUTION]\n> Careful.'), '<aside data-kind="warning"><p>Careful.</p></aside>');
  assert.ok(!looksLikeMarkdown('this | that\n\nor - so'));
});

test('a link to YouTube is told from any other', () => {
  for (const link of [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s', 'youtu.be/dQw4w9WgXcQ?si=x', 'https://m.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', ' https://youtube.com/live/dQw4w9WgXcQ ',
  ]) {
    assert.equal(videoFrom(link), 'dQw4w9WgXcQ', link);
  }
  for (const link of ['', 'words', 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ', 'https://youtube.com/@name', 'https://youtube.com/watch?v=short', 'javascript:alert(1)//youtu.be/dQw4w9WgXcQ']) {
    assert.equal(videoFrom(link), null, link);
  }
});

test('lines of code are marked, unmarked and written like the server wants them', () => {
  assert.equal(toggleLines('', 3, 3), '3');
  assert.equal(toggleLines('3', 4, 6), '3-6');
  assert.equal(toggleLines('3-6', 4, 4), '3,5-6');
  assert.equal(toggleLines('2', 2, 2), '');
  assert.equal(linesFrom(' 2, 4 - 6 '), '2,4-6');
  assert.equal(linesFrom(''), '');
  for (const typed of ['two', '0', '1--2', '3;4']) assert.equal(linesFrom(typed), null, typed);
});

test('short names of languages are understood', () => {
  assert.equal(languageKey('TS'), 'typescript');
  assert.equal(languageKey('plaintext'), '');
  assert.equal(languageKey('swift'), 'swift');
  assert.equal(languageKey(null), '');
});

test('a post is scheduled only while its date is ahead', () => {
  const post = { status: 'published', publishedAt: '2030-01-01T10:00:00.000Z' };
  assert.equal(stateOf(post, Date.parse('2029-12-31')), 'scheduled');
  assert.equal(stateOf(post, Date.parse('2030-01-02')), 'published');
  assert.equal(stateOf({ status: 'draft', publishedAt: post.publishedAt }, 0), 'draft');
  assert.equal(fromField(toField(post.publishedAt)), post.publishedAt);
  assert.equal(fromField(''), null);
});

test('pictures on their way and empty lines at the end are not saved', () => {
  assert.equal(tidy('<p>a</p><figure data-upload="1"><figcaption>x</figcaption></figure><p>b</p><p></p><p></p>'), '<p>a</p><p>b</p>');
});

test('the same text in the words of the server is no lost text', () => {
  assert.equal(
    essence('<ul><li><p>a</p></li></ul><figure><img src="uploads/a.png" alt="x"><figcaption></figcaption></figure>'),
    essence('<ul><li>a</li></ul><figure><img src="uploads/a.png" alt="x" width="2" height="1"></figure>')
  );
  assert.notEqual(essence('<p>a</p>'), essence('<p>b</p>'));
  assert.notEqual(essence('<figure><img src="a" alt="x"></figure>'), essence('<figure><img src="a" alt="y"></figure>'));
  assert.notEqual(essence('<pre data-file="a.js"><code>x</code></pre>'), essence('<pre><code>x</code></pre>'));
});

const memory = () => {
  const items = new Map();
  return {
    get length() {
      return items.size;
    },
    key: (index) => [...items.keys()][index],
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  };
};

const problem = (status, message = 'no') => Object.assign(new Error(message), { status });
const settle = async () => {
  for (let index = 0; index < 20; index += 1) await Promise.resolve();
};

/** A server with one post, and a session on it. `refuse` answers the next requests with an error. */
const setUp = (t, changes = {}, storage = memory()) => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2027-01-01T10:00:00Z') });
  t.after(() => mock.timers.reset());
  const server = {
    post: {
      id: 1, title: 'One', summary: '', body: '<p>a</p>', cover: null, coverAlt: '', tags: [], publishedAt: null,
      slug: 'one', status: 'draft', updatedAt: 'v1', seoTitle: '', seoDescription: '', ...changes,
    },
    requests: [],
    refuse: null,
    version: 1,
  };
  server.write = (fields) => {
    server.version += 1;
    server.post = { ...server.post, ...fields, updatedAt: `v${server.version}` };
  };
  const save = async (id, { updatedAt, ...fields }) => {
    server.requests.push(fields);
    if (server.refuse) throw server.refuse;
    if (server.losesAnswer) {
      server.losesAnswer = false;
      server.write({ ...fields, ...server.rewrites });
      throw problem(0, 'No connection');
    }
    if (updatedAt !== server.post.updatedAt) throw problem(409);
    server.write(fields);
    return server.post;
  };
  const page = { html: server.post.body };
  const session = createPostSession({ post: server.post, save, load: async () => server.post, copies: createCopies(storage, 1, 'tab') });
  session.attach(() => page.html);
  const type = (html) => {
    page.html = html;
    session.bodyChanged();
  };
  const wait = async (ms) => {
    mock.timers.tick(ms);
    await settle();
  };
  return { server, session, type, wait, storage };
};

test('a draft saves itself after a pause, only what changed, and once', async (t) => {
  const { server, session, type, wait } = setUp(t);
  type('<p>ab</p>');
  await wait(1000);
  type('<p>abc</p>');
  await wait(1000);
  assert.equal(server.requests.length, 0);
  assert.equal(session.get().dirty, true);
  await wait(1000);
  assert.deepEqual(server.requests, [{ body: '<p>abc</p>' }]);
  assert.equal(session.get().dirty, false);
  await wait(60000);
  assert.equal(server.requests.length, 1);
});

test('someone who never pauses is saved too', async (t) => {
  const { server, type, wait } = setUp(t);
  for (let second = 0; second < 13; second += 1) {
    type(`<p>${second}</p>`);
    await wait(1000);
  }
  assert.ok(server.requests.length >= 1);
});

test('a save whose answer got lost is not mistaken for another window', async (t) => {
  const { server, session, type, wait } = setUp(t);
  server.losesAnswer = true;
  server.rewrites = { slug: 'one-more', body: '<p>saved </p>' };
  session.change({ title: 'One more ' });
  type('<p>saved</p>');
  await wait(2000);
  assert.equal(session.get().phase, 'offline');
  type('<p>saved and more</p>');
  await wait(60000);
  assert.equal(session.get().phase, 'idle');
  assert.equal(server.post.body, '<p>saved and more</p>');
  assert.equal(session.get().fields.slug, 'one-more');
});

test('another window is still noticed after a lost answer', async (t) => {
  const { server, session, type, wait } = setUp(t);
  server.losesAnswer = true;
  type('<p>mine</p>');
  await wait(2000);
  server.write({ summary: 'Theirs' });
  await wait(60000);
  assert.equal(session.get().phase, 'conflict');
  assert.equal(server.post.summary, 'Theirs');
});

test('a published post waits for its button, a copy stays in the browser', async (t) => {
  const { server, session, type, wait, storage } = setUp(t, { status: 'published', publishedAt: '2026-01-01T00:00:00.000Z' });
  type('<p>new</p>');
  await wait(60000);
  assert.equal(server.requests.length, 0);
  assert.equal(storage.length, 1);
  await session.save();
  assert.equal(server.post.body, '<p>new</p>');
  assert.equal(storage.length, 0);
});

test('without a connection the text is kept and sent again', async (t) => {
  const { server, session, type, wait, storage } = setUp(t);
  server.refuse = problem(undefined, 'No connection');
  type('<p>tunnel</p>');
  await wait(2000);
  assert.equal(session.get().phase, 'offline');
  assert.equal(storage.length, 1);
  server.refuse = null;
  await wait(4100);
  assert.equal(server.post.body, '<p>tunnel</p>');
  assert.equal(session.get().phase, 'idle');
  assert.equal(storage.length, 0);
});

test('after signing in again the text goes out', async (t) => {
  const { server, session, type, wait } = setUp(t);
  server.refuse = problem(403);
  type('<p>late</p>');
  await wait(2000);
  assert.equal(session.get().phase, 'signedOut');
  type('<p>later</p>');
  await wait(60000);
  assert.equal(server.requests.length, 1);
  server.refuse = null;
  await session.retry();
  assert.equal(server.post.body, '<p>later</p>');
});

test('two tabs: nothing is overwritten until somebody decides', async (t) => {
  const { server, session, type, wait } = setUp(t);
  server.write({ body: '<p>other</p>', title: 'Other' });
  type('<p>mine</p>');
  await wait(2000);
  assert.equal(session.get().phase, 'conflict');
  assert.equal(server.post.body, '<p>other</p>');
  await wait(60000);
  assert.equal(server.requests.length, 1);

  await session.keepMine();
  assert.equal(server.post.body, '<p>mine</p>');
  assert.equal(server.post.title, 'Other');
  assert.equal(session.get().fields.title, 'Other');
});

test('taking the other text leaves the own one to be had back', async (t) => {
  const { server, session, type, wait } = setUp(t);
  server.write({ body: '<p>other</p>' });
  type('<p>mine</p>');
  await wait(2000);
  await session.takeTheirs();
  assert.equal(session.get().fields.body, '<p>other</p>');
  assert.equal(session.get().offered.fields.body, '<p>mine</p>');
  session.restoreCopy();
  await wait(2000);
  assert.equal(server.post.body, '<p>mine</p>');
  assert.equal(session.get().offered, null);
});

test('text from a lost page is offered, the same text is not', async (t) => {
  const storage = memory();
  const first = setUp(t, {}, storage);
  first.type('<p>lost</p>');
  first.session.keepCopy();
  first.session.dispose();
  mock.timers.reset();
  const second = setUp(t, {}, storage);
  assert.equal(second.session.get().offered.fields.body, '<p>lost</p>');
  mock.timers.reset();
  const third = setUp(t, { body: '<p>lost</p>' }, storage);
  assert.equal(third.session.get().offered, null);
});

test('typing while a save is on its way is not lost', async (t) => {
  const { server, session, type, wait } = setUp(t);
  type('<p>one</p>');
  session.change({ title: 'First' });
  mock.timers.tick(1600);
  type('<p>two</p>');
  session.change({ title: 'Second' });
  await settle();
  assert.equal(session.get().fields.title, 'Second');
  await wait(3000);
  assert.equal(server.post.body, '<p>two</p>');
  assert.equal(server.post.title, 'Second');
});

test('a taken address does not hold back the text', async (t) => {
  const { server, session, type, wait } = setUp(t);
  server.refuse = problem(400, 'Taken');
  await assert.rejects(session.setAddress('other'), /Taken/);
  server.refuse = null;
  type('<p>goes on</p>');
  await wait(2000);
  assert.equal(server.post.body, '<p>goes on</p>');
  assert.equal(server.post.slug, 'one');
});

test('a full browser storage is told', async (t) => {
  const { session, type, wait } = setUp(t, {}, { ...memory(), length: 0, setItem: () => { throw new Error('full'); } });
  type('<p>x</p>');
  await wait(700);
  assert.equal(session.get().kept, false);
});

test('an older version comes back and the text it replaces is offered', async (t) => {
  const { server, session, type, wait } = setUp(t);
  type('<p>new words</p>');
  session.takeVersion({ title: 'Before', body: '<p>old words</p>' });
  assert.equal(session.get().fields.body, '<p>old words</p>');
  assert.equal(session.get().bodyVersion, 1);
  await wait(2000);
  assert.deepEqual(server.requests, [{ title: 'Before', body: '<p>old words</p>' }]);
  session.restoreCopy();
  assert.equal(session.get().fields.body, '<p>new words</p>');
  assert.equal(session.get().fields.title, 'One');
});

test('publishing that did not work is never repeated by itself, the text is', async (t) => {
  const { server, session, type, wait } = setUp(t);
  for (const refusal of [problem(0, 'No connection'), problem(403)]) {
    server.refuse = refusal;
    type(`<p>${refusal.status}</p>`);
    await assert.rejects(session.act({ status: 'published' }));
    server.refuse = null;
    await session.retry();
    await wait(60000);
    assert.equal(server.post.status, 'draft');
    assert.equal(server.post.body, `<p>${refusal.status}</p>`);
    assert.equal(session.get().phase, 'idle');
  }
});

test('changes of a published post do not go out after a failed "Back to draft"', async (t) => {
  const { server, session, type, wait } = setUp(t, { status: 'published', publishedAt: '2026-01-01T00:00:00.000Z' });
  server.refuse = problem(0, 'No connection');
  type('<p>half a thought</p>');
  await assert.rejects(session.act({ status: 'draft' }));
  server.refuse = null;
  await session.retry();
  await wait(60000);
  assert.equal(server.post.body, '<p>a</p>');
  assert.equal(server.post.status, 'published');
  assert.equal(session.get().dirty, true);
});

test('a page that was left sends nothing more', async (t) => {
  const { server, session, type, wait, storage } = setUp(t);
  server.refuse = problem(0, 'No connection');
  type('<p>left</p>');
  mock.timers.tick(1600);
  session.dispose();
  await settle();
  const sent = server.requests.length;
  session.change({ cover: 'late.png' });
  await wait(600000);
  assert.equal(server.requests.length, sent);
  assert.equal(storage.length, 1);
});

test('a refused address leaves what waits and what is wrong as they were', async (t) => {
  const { server, session, type, wait } = setUp(t);
  type('<p>waits</p>');
  server.refuse = problem(400, 'Taken');
  await assert.rejects(session.setAddress('other'));
  server.refuse = null;
  await wait(2000);
  assert.equal(server.post.body, '<p>waits</p>');

  server.write({ title: 'Theirs' });
  type('<p>mine</p>');
  await wait(2000);
  assert.equal(session.get().phase, 'conflict');
  await assert.rejects(session.setAddress('third'));
  assert.equal(session.get().phase, 'conflict');
});

test('looking through older versions keeps the text that was typed', async (t) => {
  const { session, type } = setUp(t, { status: 'published', publishedAt: '2026-01-01T00:00:00.000Z' });
  type('<p>typed</p>');
  session.takeVersion({ title: 'Before', body: '<p>old</p>' });
  session.takeVersion({ title: 'Long before', body: '<p>older</p>' });
  assert.equal(session.get().offered.fields.body, '<p>typed</p>');
});

test('taking a copy back sets aside what was written since', async (t) => {
  const { session, type } = setUp(t, { status: 'published', publishedAt: '2026-01-01T00:00:00.000Z' });
  type('<p>typed</p>');
  session.takeVersion({ title: 'Before', body: '<p>old</p>' });
  type('<p>old and new words</p>');
  session.restoreCopy();
  assert.equal(session.get().fields.body, '<p>typed</p>');
  assert.equal(session.get().offered.fields.body, '<p>old and new words</p>');
  session.restoreCopy();
  assert.equal(session.get().fields.body, '<p>old and new words</p>');
});

test('the list is searched, narrowed to a tag and put in order', () => {
  const post = (id, changes) => ({ id, title: `T${id}`, summary: '', slug: `s-${id}`, tags: [], status: 'draft', publishedAt: null, readingMinutes: 1, updatedAt: `2027-01-0${id}`, ...changes });
  const posts = [
    post(1, { tags: ['Node'], title: 'Zebra' }),
    post(2, { tags: ['node', 'CSS'], title: 'Ape 10', readingMinutes: 9 }),
    post(3, { status: 'trash', tags: ['Node'], title: 'Ape 2' }),
  ];
  const ids = (options) => shownPosts(posts, options).map(({ id }) => id);
  assert.deepEqual(ids({}), [1, 2]);
  assert.deepEqual(ids({ tag: 'NODE', order: 'edited' }), [2, 1]);
  assert.deepEqual(ids({ search: ' css ' }), [2]);
  assert.deepEqual(ids({ order: 'title' }), [2, 1]);
  assert.deepEqual(ids({ view: 'trash' }), [3]);
  assert.deepEqual(tagCounts(posts), [['CSS', 1], ['Node', 3]]);
});
