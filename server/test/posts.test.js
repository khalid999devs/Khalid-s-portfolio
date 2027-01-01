'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { mkdtempSync, existsSync, readdirSync, rmSync } = require('fs');
const { tmpdir } = require('os');
const { join } = require('path');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';

// The uploads root is fixed when uploadPaths loads, so it is set first.
const scratch = mkdtempSync(join(tmpdir(), 'posts-'));
process.env.UPLOADS_DIR = join(scratch, 'uploads');

const express = require('express');
const cookieParser = require('cookie-parser');
const env = require('../config/env');
const { Post } = require('../models');
const table = require('./support/postTable')(require('../models'));
const router = require('../routers/posts');
const errorHandler = require('../middlewares/errorHandler');
const { giveSession } = require('./support/adminAccount');

// The blog routes: the real router, middlewares and controllers over a real
// socket. Only the table is a stand-in.

const app = express();
app.use(express.json({ limit: env.postBodyLimit }));
app.use(cookieParser(env.cookieSecret));
app.get('/session', giveSession);
app.use('/api/posts', router);
app.use(errorHandler);

const png = (width = 640, height = 480) => {
  const bytes = Buffer.alloc(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
  bytes.write('IHDR', 12, 'ascii');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
};
const GIF = Buffer.from('GIF89a\x20\x00\x10\x00\x00\x00\x00', 'latin1');
const PDF = Buffer.from('%PDF-1.4\n%%EOF\n');

let server;
let base;
let cookie;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  cookie = (await fetch(`${base}/session`)).headers.getSetCookie()[0].split(';')[0];
});

test.beforeEach(async () => {
  await table.clear();
  rmSync(join(scratch, 'uploads'), { recursive: true, force: true });
});

test.after(() => {
  server.closeAllConnections();
  server.close();
  rmSync(scratch, { recursive: true, force: true });
});

const send = async (method, path, body, { signedIn = true } = {}) => {
  const json = body !== undefined && !(body instanceof FormData);
  const response = await fetch(`${base}/api/posts${path}`, {
    method,
    headers: {
      ...(signedIn ? { cookie } : {}),
      ...(json ? { 'content-type': 'application/json' } : {}),
    },
    body: json ? JSON.stringify(body) : body,
  });
  return { status: response.status, headers: response.headers, ...(await response.json()) };
};

const visit = (path) => send('GET', path, undefined, { signedIn: false });
const text = async (path) => {
  const response = await fetch(`${base}/api/posts${path}`);
  return { type: response.headers.get('content-type'), body: await response.text() };
};

const DAY = 24 * 60 * 60 * 1000;
const fromNow = (ms) => new Date(Date.now() + ms).toISOString();

const patch = async (id, fields) => {
  const answer = await send('PATCH', `/${id}`, fields);
  assert.equal(answer.status, 200, answer.msg);
  return answer.result;
};

const draft = async (title, fields = {}) => {
  const { status, result } = await send('POST', '', { title });
  assert.equal(status, 201);
  return Object.keys(fields).length ? patch(result.id, fields) : result;
};

const publish = (title, fields = {}) =>
  draft(title, { body: `<p>Text of ${title}</p>`, status: 'published', ...fields });

const files = (field, ...contents) => {
  const form = new FormData();
  contents.forEach((bytes, index) => form.append(field, new Blob([bytes]), `file-${index}.png`));
  return form;
};

const onDisk = (id) => {
  const folder = join(scratch, 'uploads', 'posts', String(id));
  return existsSync(folder) ? readdirSync(folder).sort() : [];
};

const CARD = [
  'id', 'slug', 'title', 'summary', 'cover', 'coverSize', 'coverAlt', 'tags',
  'publishedAt', 'updatedAt', 'readingMinutes',
].sort();

test('without a session nothing of the admin side answers', async () => {
  const { id } = await draft('Secret plan');
  const routes = [
    ['GET', '/admin'],
    ['GET', `/admin/${id}`],
    ['POST', '', { title: 'x' }],
    ['POST', `/${id}/copy`],
    ['GET', `/admin/${id}/versions`],
    ['PATCH', '/tags', { from: 'a', to: 'b' }],
    ['PATCH', `/${id}`, { title: 'x' }],
    ['DELETE', `/${id}`],
    ['DELETE', `/${id}?forever=1`],
    ['POST', `/${id}/cover`, files('postCover', png())],
    ['POST', `/${id}/pictures`, files('postPicture', png())],
  ];
  for (const [method, path, body] of routes) {
    const answer = await send(method, path, body, { signedIn: false });
    assert.equal(answer.status, 403, `${method} ${path}`);
    assert.equal(answer.result, undefined);
  }
  assert.deepEqual(onDisk(id), []);
  assert.equal((await send('GET', `/admin/${id}`)).result.title, 'Secret plan');
});

test('a new post is an empty draft, and its address follows the title', async () => {
  const post = await draft();
  assert.equal(post.status, 'draft');
  assert.equal(post.title, '');
  assert.match(post.slug, /^draft-/);
  assert.deepEqual(post.tags, []);

  assert.equal((await patch(post.id, { title: 'Jump detection, on the phone!' })).slug, 'jump-detection-on-the-phone');
  assert.equal((await patch(post.id, { title: "It's Café №2" })).slug, 'its-cafe-no2');
  assert.equal((await patch(post.id, { title: 'আমার লেখা' })).slug, `post-${post.id}`);
  assert.equal((await patch(post.id, { title: 'Back again' })).slug, 'back-again');
});

test('an address written by hand stays, and an empty one is made from the title', async () => {
  const post = await draft('First words', { slug: 'My Own Address' });
  assert.equal(post.slug, 'my-own-address');
  assert.equal((await patch(post.id, { title: 'Other words' })).slug, 'my-own-address');
  assert.equal((await patch(post.id, { slug: '' })).slug, 'other-words');
  assert.equal((await send('PATCH', `/${post.id}`, { slug: '../..' })).status, 400);
});

test('two posts never share an address', async () => {
  assert.equal((await draft('Same')).slug, 'same');
  assert.equal((await draft('Same')).slug, 'same-2');
  const third = await draft('Same');
  assert.equal(third.slug, 'same-3');

  const clash = await send('PATCH', `/${third.id}`, { slug: 'same' });
  assert.equal(clash.status, 400);
  assert.match(clash.msg, /already taken/);
  assert.equal((await draft('Admin')).slug, 'admin-2');
  assert.equal((await send('PATCH', `/${third.id}`, { slug: 'feed' })).status, 400);
});

test('an old address of a public post keeps working and is given to nobody else', async () => {
  const post = await publish('First name');
  assert.equal((await patch(post.id, { title: 'Second name' })).slug, 'first-name');

  const moved = await patch(post.id, { slug: 'second-name' });
  assert.deepEqual(moved.previousSlugs, ['first-name']);
  await patch(post.id, { slug: 'third-name' });

  for (const slug of ['first-name', 'second-name', 'third-name', 'First-Name']) {
    const answer = await visit(`/${slug}`);
    assert.equal(answer.status, 200, slug);
    assert.equal(answer.result.slug, 'third-name');
  }
  for (const part of ['first', 'name', 'first-nam', '%25', 'first_name']) {
    assert.equal((await visit(`/${part}`)).status, 404, part);
  }

  assert.equal((await draft('First name')).slug, 'first-name-2');
  const other = await draft('Other');
  assert.equal((await send('PATCH', `/${other.id}`, { slug: 'second-name' })).status, 400);

  // Back to an old one: it is the address again, not a former one.
  const back = await patch(post.id, { slug: 'first-name' });
  assert.deepEqual(back.previousSlugs, ['second-name', 'third-name']);
});

test('visitors see published posts only, newest first, and never a private field', async () => {
  await publish('Older', { publishedAt: fromNow(-3 * DAY) });
  await publish('Newer', { publishedAt: fromNow(-DAY), tags: ['React'] });
  await draft('Secret draft', { body: '<p>secret words</p>' });
  await draft('Secret dated', { body: '<p>secret words</p>', publishedAt: fromNow(-DAY) });
  await publish('Secret future', { body: '<p>secret words</p>', publishedAt: fromNow(DAY) });
  const gone = await publish('Secret trash', { body: '<p>secret words</p>' });
  assert.equal((await send('DELETE', `/${gone.id}`)).status, 200);

  const { result } = await visit('');
  assert.deepEqual(result.map((post) => post.title), ['Newer', 'Older']);
  for (const card of result) assert.deepEqual(Object.keys(card).sort(), CARD);

  for (const slug of ['secret-draft', 'secret-dated', 'secret-future', 'secret-trash', 'nothing', "x'--"]) {
    const answer = await visit(`/${slug}`);
    assert.equal(answer.status, 404, slug);
    assert.doesNotMatch(JSON.stringify(answer), /secret words/);
  }
  const single = await visit('/newer');
  assert.deepEqual(Object.keys(single.result).sort(), [...CARD, 'body', 'previousSlugs', 'seoTitle', 'seoDescription'].sort());

  for (const path of ['/feed.xml', '/sitemap.xml']) {
    const { body } = await text(path);
    assert.doesNotMatch(body, /secret/i, path);
    assert.match(body, /\/blog\/newer</);
  }
});

test('a draft of a post that was public is gone from every address', async () => {
  const post = await publish('Taken back');
  await patch(post.id, { slug: 'moved' });
  const back = await patch(post.id, { status: 'draft' });
  assert.notEqual(back.publishedAt, null);
  assert.equal((await visit('/moved')).status, 404);
  assert.equal((await visit('/taken-back')).status, 404);

  const again = await patch(post.id, { status: 'published' });
  assert.equal(again.publishedAt, back.publishedAt);
  assert.equal((await visit('/taken-back')).status, 200);
});

test('publishing needs a title and a text, and fills date and summary', async () => {
  const untitled = await draft('', { body: '<p>a</p>' });
  assert.equal((await send('PATCH', `/${untitled.id}`, { status: 'published' })).status, 400);
  const empty = await draft('Empty', { body: '<p> </p>' });
  assert.equal((await send('PATCH', `/${empty.id}`, { status: 'published' })).status, 400);
  assert.equal((await send('GET', `/admin/${empty.id}`)).result.status, 'draft');

  const post = await publish('Good', { body: '<h2>Part</h2><p>One &amp; two.</p>' });
  assert.equal(post.summary, 'One & two.');
  assert.ok(Math.abs(new Date(post.publishedAt) - Date.now()) < 5000);
  assert.equal(post.readingMinutes, 1);
  assert.equal((await visit('/good')).status, 200);

  // A public post cannot be emptied either.
  assert.equal((await send('PATCH', `/${post.id}`, { body: '' })).status, 400);
});

test('the text is cleaned before it is stored', async () => {
  const post = await draft('Clean', {
    body: '<p onclick="x()">a</p><script>alert(1)</script><img src="https://example.com/a.png">',
  });
  assert.equal(post.body, '<p>a</p>');
  assert.equal((await table.row(post.id)).body, '<p>a</p>');
});

test('fields outside the list, wrong types and too much of something are refused', async () => {
  const { id } = await draft('Limits');
  const refused = [
    { id: 9 },
    { createdAt: fromNow(0) },
    { readingMinutes: 1 },
    { previousSlugs: ['x'] },
    { coverSize: { width: 1, height: 1 } },
    { title: 7 },
    { title: 'a'.repeat(201) },
    { summary: 'a'.repeat(321) },
    { coverAlt: 'a'.repeat(321) },
    { body: { html: 'x' } },
    { body: 'a'.repeat(921601) },
    { tags: 'React' },
    { tags: [1] },
    { tags: ['a'.repeat(33)] },
    { tags: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] },
    { status: 'public' },
    { publishedAt: 'soon' },
    { publishedAt: '1970-01-01T00:00:00Z' },
    { publishedAt: 5 },
    {},
  ];
  for (const fields of refused) {
    const answer = await send('PATCH', `/${id}`, fields);
    assert.equal(answer.status, 400, JSON.stringify(fields).slice(0, 80));
  }
  assert.equal((await send('PATCH', `/${id}`, { body: 'a'.repeat(1100000) })).status, 413);
  assert.deepEqual(
    (await patch(id, { tags: [' React ', 'react', '', 'React  Native'] })).tags,
    ['React', 'React Native']
  );
});

test('an id that is not one, or that no post has', async () => {
  for (const id of ['abc', '1abc', '0', '-1', '1.5']) {
    assert.equal((await send('PATCH', `/${id}`, { title: 'x' })).status, 400, id);
    assert.equal((await send('DELETE', `/${id}?forever=1`)).status, 400, id);
    assert.equal((await send('POST', `/${id}/pictures`, files('postPicture', png()))).status, 400, id);
  }
  assert.equal((await send('PATCH', '/999', { title: 'x' })).status, 404);
  assert.equal((await send('POST', '/999/pictures', files('postPicture', png()))).status, 404);
  assert.deepEqual(onDisk(999), []);
});

test('two tabs: the second save is told instead of overwriting', async () => {
  const opened = await draft('Shared');
  const first = await patch(opened.id, { body: '<p>first</p>', updatedAt: opened.updatedAt });
  assert.notEqual(first.updatedAt, opened.updatedAt);

  const second = await send('PATCH', `/${opened.id}`, { body: '<p>second</p>', updatedAt: opened.updatedAt });
  assert.equal(second.status, 409);
  assert.equal((await send('GET', `/admin/${opened.id}`)).result.body, '<p>first</p>');

  assert.equal((await patch(opened.id, { body: '<p>second</p>', updatedAt: first.updatedAt })).body, '<p>second</p>');
  assert.equal((await send('PATCH', `/${opened.id}`, { title: 'x', updatedAt: 'nonsense' })).status, 409);
});

test('of several saves at the same moment only one is written', async () => {
  const { id, updatedAt } = await draft('Race');
  const answers = await Promise.all(
    [1, 2, 3, 4, 5].map((n) => send('PATCH', `/${id}`, { body: `<p>${n}</p>`, updatedAt }))
  );
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409, 409, 409, 409]);
});

test('delete goes to the trash, comes back, and is final only from there', async () => {
  const post = await publish('Going');
  const upload = await send('POST', `/${post.id}/pictures`, files('postPicture', png()));
  assert.equal(upload.status, 200);

  assert.equal((await send('DELETE', `/${post.id}?forever=1`)).status, 400);
  assert.equal((await visit('/going')).status, 200);

  await send('DELETE', `/${post.id}`);
  assert.equal((await visit('/going')).status, 404);
  assert.equal((await send('PATCH', `/${post.id}`, { body: '<p>x</p>' })).status, 400);
  assert.equal((await send('PATCH', `/${post.id}`, { status: 'published' })).status, 400);

  const restored = await patch(post.id, { status: 'draft' });
  assert.equal(restored.body, '<p>Text of Going</p>');
  assert.equal(onDisk(post.id).length, 1);

  await send('DELETE', `/${post.id}`);
  assert.equal((await send('DELETE', `/${post.id}?forever=1`)).status, 200);
  assert.equal((await send('GET', `/admin/${post.id}`)).status, 404);
  assert.equal(existsSync(join(scratch, 'uploads', 'posts', String(post.id))), false);
});

test('a picture another post shows outlives its own post', async () => {
  const first = await draft('First');
  const { result } = await send('POST', `/${first.id}/pictures`, files('postPicture', png(), png()));
  await draft('Second', { body: `<figure><img src="${result[0].url}"></figure>` });

  await send('DELETE', `/${first.id}`);
  await send('DELETE', `/${first.id}?forever=1`);
  assert.deepEqual(onDisk(first.id), [result[0].url.split('/').pop()]);
});

test('pictures are stored under a random name with their size', async () => {
  const { id } = await draft('Pictures');
  const { status, result } = await send('POST', `/${id}/pictures`, files('postPicture', png(1200, 800), GIF));

  assert.equal(status, 200);
  assert.deepEqual(result.map(({ width, height }) => [width, height]), [[1200, 800], [32, 16]]);
  assert.match(result[0].url, new RegExp(`^uploads/posts/${id}/postPicture_[0-9a-f]{32}\\.png$`));
  assert.match(result[1].url, /\.gif$/);

  const { body } = await patch(id, { body: `<img src="${result[0].url}" alt="A">` });
  assert.equal(body, `<figure><img src="${result[0].url}" alt="A" width="1200" height="800"></figure>`);
});

test('an upload that is not a picture leaves nothing behind', async () => {
  const { id } = await draft('Bad files');
  const broken = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const refused = [
    ['pictures', files('postPicture', PDF)],
    ['pictures', files('postPicture', png(), Buffer.from('<svg onload="alert(1)"></svg>'))],
    ['pictures', files('postPicture', png(), broken)],
    ['pictures', files('postCover', png())],
    ['pictures', files('postPicture', ...Array(13).fill(png()))],
    ['pictures', files('postPicture', Buffer.concat([png(), Buffer.alloc(20 * 1024 * 1024)]))],
    ['pictures', new FormData()],
    ['cover', files('postCover', GIF)],
    ['cover', files('postCover', png(), png())],
    ['cover', files('postPicture', png())],
  ];
  for (const [route, form] of refused) {
    assert.equal((await send('POST', `/${id}/${route}`, form)).status, 400);
    assert.deepEqual(onDisk(id), []);
  }
});

test('a cover is uploaded first and shown once it is saved', async () => {
  const post = await publish('Cover');
  const { result } = await send('POST', `/${post.id}/cover`, files('postCover', png(1600, 900)));
  assert.deepEqual(result.coverSize, { width: 1600, height: 900 });
  assert.equal((await visit('/cover')).result.cover, null);

  await patch(post.id, { cover: result.cover, coverAlt: 'A view' });
  const shown = (await visit('/cover')).result;
  assert.equal(shown.cover, result.cover);
  assert.deepEqual(shown.coverSize, result.coverSize);

  const other = await draft('Other');
  const name = result.cover.split('/').pop();
  for (const cover of [
    result.cover,
    `uploads/posts/${other.id}/../${post.id}/${name}`,
    `uploads/posts/${other.id}/${name}`,
    '../../index.js',
    'https://example.com/a.png',
    7,
  ]) {
    assert.equal((await send('PATCH', `/${other.id}`, { cover })).status, 400, String(cover));
  }

  const removed = await patch(post.id, { cover: null });
  assert.equal(removed.cover, null);
  assert.equal(removed.coverSize, null);
});

test('feed and sitemap hold their text escaped', async () => {
  await publish('Q&A: <b>"x"</b> ]]>', { summary: 'a < b & c', tags: ['C & C++'] });
  await publish('Planned earlier', { publishedAt: fromNow(-2 * DAY) });

  const feed = await text('/feed.xml');
  assert.match(feed.type, /^application\/rss\+xml/);
  assert.match(feed.body, /<title>Q&amp;A: &lt;b&gt;&quot;x&quot;&lt;\/b&gt; \]\]&gt;<\/title>/);
  assert.match(feed.body, /<description>a &lt; b &amp; c<\/description>/);
  assert.match(feed.body, /<category>C &amp; C\+\+<\/category>/);
  assert.match(feed.body, /<link>https:\/\/khalidahammed\.com\/blog\/q-a-b-x-b<\/link>/);

  const map = await text('/sitemap.xml');
  assert.match(map.type, /^application\/xml/);
  assert.equal(map.body.match(/<url>/g).length, 2);
  assert.match(map.body, /<lastmod>\d{4}-\d\d-\d\dT[\d:.]+Z<\/lastmod>/);
});

test('the feed holds the latest 20, and both files stand with no posts at all', async () => {
  assert.match((await text('/feed.xml')).body, /<\/channel>/);
  assert.match((await text('/sitemap.xml')).body, /<\/urlset>/);
  for (let n = 1; n <= 22; n += 1) await publish(`Post ${n}`, { publishedAt: fromNow(-n * DAY) });

  const { body } = await text('/feed.xml');
  assert.equal(body.match(/<item>/g).length, 20);
  assert.doesNotMatch(body, /blog\/post-21</);
});

test('the admin list has every state and no text', async () => {
  await draft('One', { body: '<p>words</p>' });
  await publish('Two');
  const { result, headers } = await send('GET', '/admin');
  assert.deepEqual(result.map(({ title, status }) => [title, status]), [['Two', 'published'], ['One', 'draft']]);
  assert.ok(result.every((post) => !('body' in post)));
  assert.equal(headers.get('cache-control'), 'no-store');
});

test('a copy is a draft of its own, with files of its own', async () => {
  const { id } = await draft('Original');
  const { result: [picture] } = await send('POST', `/${id}/pictures`, files('postPicture', png()));
  const { result: { cover } } = await send('POST', `/${id}/cover`, files('postCover', png(9, 9)));
  const post = await patch(id, {
    body: `<p>a</p><img src="${picture.url}">`, cover, tags: ['React'], seoTitle: 'For search', status: 'published',
  });

  const { status, result: copy } = await send('POST', `/${id}/copy`);
  assert.equal(status, 201);
  assert.equal(copy.title, 'Original (copy)');
  assert.equal(copy.status, 'draft');
  assert.equal(copy.publishedAt, null);
  assert.deepEqual(copy.tags, ['React']);

  const { result: full } = await send('GET', `/admin/${copy.id}`);
  assert.equal(full.body, post.body.replaceAll(`posts/${id}/`, `posts/${copy.id}/`));
  assert.equal(full.cover, cover.replace(`posts/${id}/`, `posts/${copy.id}/`));
  assert.equal(full.seoTitle, 'For search');
  assert.deepEqual(onDisk(copy.id), onDisk(id));

  await send('DELETE', `/${id}`);
  await send('DELETE', `/${id}?forever=1`);
  assert.equal(onDisk(copy.id).length, 2);
  assert.equal((await patch(copy.id, { status: 'published' })).slug, 'original-copy');
});

test('a very long title still has room to say that it is a copy', async () => {
  const { id } = await draft('a'.repeat(200));
  const { result } = await send('POST', `/${id}/copy`);
  assert.equal(result.title.length, 200);
  assert.match(result.title, /a \(copy\)$/);
});

test('a tag is renamed, merged and removed in every post', async () => {
  const one = await publish('One', { tags: ['React', 'CSS'] });
  const two = await draft('Two', { tags: ['ReactJS', 'React'] });
  const tagsOf = async ({ id }) => (await table.row(id)).tags && JSON.parse((await table.row(id)).tags);

  assert.equal((await send('PATCH', '/tags', { from: 'reactjs', to: 'React' })).result.posts, 1);
  assert.deepEqual(await tagsOf(two), ['React']);
  await send('PATCH', '/tags', { from: 'React', to: ' React  Native ' });
  assert.deepEqual(await tagsOf(one), ['React Native', 'CSS']);
  await send('PATCH', '/tags', { from: 'CSS', to: '' });
  assert.deepEqual(await tagsOf(one), ['React Native']);

  // An editor that was open meanwhile can still save.
  assert.equal((await patch(one.id, { summary: 'b', updatedAt: one.updatedAt })).summary, 'b');
  for (const body of [{}, { from: '' }, { from: ['a'], to: 'b' }, { from: 'a', to: {} }, { from: 'a', to: 'b'.repeat(33) }]) {
    assert.equal((await send('PATCH', '/tags', body)).status, 400, JSON.stringify(body));
  }
});

test('the text before a change is kept and can be read again', async () => {
  const post = await publish('Kept', { body: '<p>first</p>' });
  await patch(post.id, { body: '<p>second</p>' });
  await patch(post.id, { summary: 'No other text' });
  await patch(post.id, { body: '<p>third</p>' });

  const { result } = await send('GET', `/admin/${post.id}/versions`);
  assert.equal(result.length, 2);
  assert.ok(result.every((version) => !('body' in version)));
  const { result: version } = await send('GET', `/admin/${post.id}/versions/${result[0].id}`);
  assert.equal(version.body, '<p>second</p>');

  const other = await draft('Other');
  assert.equal((await send('GET', `/admin/${other.id}/versions/${result[0].id}`)).status, 404);
  assert.equal((await send('GET', `/admin/${post.id}/versions/1abc`)).status, 404);
  assert.equal((await send('GET', `/admin/${post.id}/versions`, undefined, { signedIn: false })).status, 403);
});

test('a draft that saves itself keeps one text in a while, and no post keeps more than 30', async () => {
  const quiet = await draft('Quiet', { body: '<p>0</p>' });
  for (let n = 1; n < 6; n += 1) await patch(quiet.id, { body: `<p>${n}</p>` });
  assert.equal((await send('GET', `/admin/${quiet.id}/versions`)).result.length, 1);

  const loud = await publish('Loud');
  for (let n = 0; n < 34; n += 1) await patch(loud.id, { body: `<p>${n}</p>` });
  const { result } = await send('GET', `/admin/${loud.id}/versions`);
  assert.equal(result.length, 30);
  assert.equal((await send('GET', `/admin/${loud.id}/versions/${result[0].id}`)).result.body, '<p>32</p>');
});

test('the feed carries the whole text with every block as plain HTML', async () => {
  await publish('Blocks', {
    body:
      '<aside data-kind="warning"><p>careful</p></aside><ul data-kind="todo"><li data-done="true">done</li></ul>' +
      '<figure data-video="dQw4w9WgXcQ"><figcaption>A film</figcaption></figure>' +
      '<details><summary>More</summary><p>inside</p></details><pre data-file="a.js" data-lines="1"><code>x</code></pre>',
  });
  const { body } = await text('/feed.xml');
  const [, content] = /<content:encoded>(.*?)<\/content:encoded>/s.exec(body);
  const html = content.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  assert.match(html, /<strong>Watch out<\/strong><\/p><p>careful<\/p><\/blockquote>/);
  assert.match(html, /<li>☑ done/);
  assert.match(html, /watch\?v=dQw4w9WgXcQ">Watch the video<\/a>: A film/);
  assert.match(html, /<strong>More<\/strong><\/p><p>inside<\/p>/);
  assert.doesNotMatch(html, /data-|<aside|<details/);
});

test('drafts that start with one title at the same moment each get an address', async () => {
  for (const title of ['Same', '']) {
    const answers = await Promise.all(Array.from({ length: 6 }, () => send('POST', '', { title })));
    assert.deepEqual(answers.map(({ status }) => status), Array(6).fill(201), title);
    assert.equal(new Set(answers.map(({ result }) => result.slug)).size, 6);
  }
});

test('a save does not bring back the tags another tab renamed meanwhile', async (t) => {
  const { id } = await draft('Open', { tags: ['Old'] });
  const update = Post.update;
  t.mock.method(Post, 'update', async (values, options) => {
    (await table.row(id)).tags = '["New"]';
    return update(values, options);
  });
  await patch(id, { summary: 'A word' });
  assert.equal((await table.row(id)).tags, '["New"]');
  await patch(id, { tags: ['Mine'] });
  assert.equal((await table.row(id)).tags, '["Mine"]');
});

test('a tag is renamed with its rows locked', async (t) => {
  await draft('One', { tags: ['Old'] });
  const read = t.mock.method(Post, 'findAll');
  await send('PATCH', '/tags', { from: 'Old', to: 'New' });
  const { transaction, lock } = read.mock.calls[0].arguments[0];
  assert.ok(transaction && lock);
});

test('a post with a broken column does not take the lists down', async () => {
  const broken = await publish('Broken', { tags: ['a'] });
  await publish('Fine', { tags: ['b'] });
  for (const value of ['not json', '{}', 'null', '']) {
    Object.assign(await table.row(broken.id), { tags: value, previousSlugs: value, coverSize: 'not json' });
    for (const path of ['', '/broken']) assert.equal((await visit(path)).status, 200, `${path} ${value}`);
    assert.equal((await send('GET', '/admin')).result.length, 2);
    assert.match((await text('/feed.xml')).body, /Broken[\s\S]*Fine|Fine[\s\S]*Broken/);
  }
});

test('the title of a copy is never cut inside an emoji', async () => {
  const { id } = await draft(`${'a'.repeat(192)}🚀 end`);
  const { result } = await send('POST', `/${id}/copy`);
  assert.equal(result.title, `${'a'.repeat(192)} (copy)`);
});
