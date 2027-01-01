'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } = require('fs');
const { tmpdir } = require('os');
const { dirname, join } = require('path');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';

const scratch = mkdtempSync(join(tmpdir(), 'live-'));
process.env.UPLOADS_DIR = join(scratch, 'uploads');
process.env.SITE_DIR = join(scratch, 'site');

const express = require('express');
const cookieParser = require('cookie-parser');
const env = require('../config/env');
const { giveSession } = require('./support/adminAccount');
const posts = require('../controllers/posts');
const projects = require('../controllers/projects');
const lab = require('../controllers/lab');
const { printOf, shareName } = require('../utils/pages/facts');
const { plainHtml } = require('../utils/pages/render');
const { SITE, labPath, postPath, projectPath } = require('../utils/pages/tags');

// What the server writes into the folder of the website, judged by the same
// checks the build uses.

const API = 'https://api.khalidahammed.com';
const LOOK = 'look';
const site = process.env.SITE_DIR;
const TEMPLATE =
  '<!doctype html><html lang="en"><head><meta name="theme-color" content="#0b0b0c" /><meta property="og:site_name" content="K" />' +
  '<meta property="og:locale" content="en_US" /><!--page-meta--><!--/page-meta--></head><body><!--page-text--></body></html>';
const card = (name) => ({ url: `${SITE}/share/${name}.jpg`, width: 1200, height: 630, alt: `The ${name}` });

const post = (id, changes = {}) => ({
  id, slug: `post-${id}`, title: `Post number ${id} about apps`, summary: 'What I learned while I was building an app for phones, told in a few minutes.',
  body: '<h2>First</h2><p>Some <b>words</b> and <a href="/projects">my projects</a>.</p>', tags: ['iOS'], readingMinutes: 2, previousSlugs: [],
  publishedAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', ...changes,
});
const project = (id, changes = {}) => ({
  id, value: `app-${id}`, title: `App ${id}`, subtitle: 'an app for iPhone', overview: 'It counts jumps with the camera of a phone. I built the app and the server alone.',
  role: ['Developer'], techStack: ['SWIFT'], thumbnailContents: [], sliderContents: [], videos: [], links: [], createdAt: '2026-01-01T00:00:00.000Z', ...changes,
});

const thing = (id, changes = {}) => ({
  id, slug: `thing-${id}`, previousSlugs: [], builtin: null, name: `Thing ${id}`, line: 'A small thing that draws light on a wall, and you can move the lamp.',
  description: null, body: '<h2>How it works</h2><p>Every dot asks how far the wall is.</p>', picture: null, pictureSize: null, links: [],
  createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', ...changes,
});
const jump = (changes = {}) => thing(90, { slug: 'jump', builtin: 'jump', name: 'Jump AI', body: null, line: 'Jump, and it counts.', description: 'Jump in front of your camera and it counts, right in the browser.', ...changes });

const put = (name, content) => {
  const file = join(site, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};
const PATHS = { post: postPath, project: projectPath, lab: labPath };
const pathOf = (kind, row) => PATHS[kind](row);

/** The folder as a build of these leaves it. */
const build = (content) => {
  rmSync(site, { recursive: true, force: true });
  put('index.html', TEMPLATE);
  const pages = {};
  const rows = [...content.posts.map((row) => ['post', row]), ...content.projects.map((row) => ['project', row]), ...(content.things ?? []).map((row) => ['lab', row])];
  rows.forEach(([kind, row]) => {
    pages[pathOf(kind, row)] = { print: printOf(kind, row), share: shareName(kind, row, LOOK) };
    put(`pages${decodeURI(pathOf(kind, row))}.html`, `built ${row.title ?? row.name}`);
    put(`share/${shareName(kind, row, LOOK)}`, 'picture');
  });
  put('pages/built.json', JSON.stringify({ api: API, look: LOOK, words: {}, cards: { blog: card('blog'), projects: card('projects'), codingLab: card('coding-lab') }, things: { jump: card('lab-jump') }, pages }));
  put('sitemap.xml', `<?xml version="1.0"?>\n<urlset xmlns="x">\n${['/', ...Object.keys(pages)].map((path) => `  <url>\n    <loc>${SITE}${path}</loc>\n    <lastmod>2026-12-01</lastmod>\n  </url>`).join('\n')}\n</urlset>\n`);
};

const quiet = { error() {} };
const makeOne = (content, log = quiet) => require('../utils/pages/live').makeLive({ folder: site, load: async () => content, log });
const has = (name) => existsSync(join(site, name));
const read = (name) => readFileSync(join(site, name), 'utf8');

/** The start of a JPEG of this size, padded to `length`. */
const jpeg = (width = 1200, height = 630, length = 2000) => {
  const bytes = Buffer.alloc(length);
  bytes.set([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8]);
  bytes.writeUInt16BE(height, 7);
  bytes.writeUInt16BE(width, 9);
  return bytes;
};

let problemsOf;
test.before(async () => {
  const check = await import('../../client/scripts/checkPage.mjs');
  problemsOf = (page) => [...check.problemsOf(page), ...check.adviceOf(page.html)];
});
test.after(() => rmSync(scratch, { recursive: true, force: true }));

const content = () => ({ posts: [post(1), post(2)], projects: [project(1), project(2)] });

test('nothing is written for what is as it was built', async () => {
  const now = content();
  build(now);
  const state = await makeOne(now).refresh();
  assert.deepEqual(state, { pages: {}, gone: [], moved: [] });
  assert.ok(has('live/state.json'));
  assert.ok(!has('live/sitemap.xml') && !has('live/pages'));
});

test('without a site beside the server nothing happens', async () => {
  rmSync(site, { recursive: true, force: true });
  const live = makeOne(content());
  assert.equal(await live.refresh(), null);
  assert.ok(!live.isOn() && !existsSync(site));
});

test('a new post and a new project have whole pages and stand in the sitemap', async () => {
  build(content());
  const now = content();
  now.posts.push(post(3, { cover: 'uploads/a b.webp' }));
  now.projects.push(project(3, { value: "khalid's-app", overview: '<p>What it is and who it is for, in a few words for everybody.</p><h3>The hard part</h3><p>It was hard.</p>', siteLink: 'https://example.com', codeLink: 'https://github.com/a/b' }));
  await makeOne(now).refresh();
  for (const [kind, row] of [['post', now.posts[2]], ['project', now.projects[2]]]) {
    const path = pathOf(kind, row);
    const html = read(`live/pages${path}.html`);
    assert.deepEqual(problemsOf({ url: SITE + path, html }), [], path);
    assert.match(html, new RegExp(`data-page="${path}"`));
    // The picture is not drawn yet, and a WebP is none for several apps.
    assert.match(html, new RegExp(`og:image" content="${SITE}/share/${kind === 'post' ? 'blog' : 'projects'}.jpg"`));
    assert.match(read('live/sitemap.xml'), new RegExp(`<loc>${SITE}${path}</loc>`));
  }
  assert.match(read('live/sitemap.xml'), new RegExp(`<image:loc>${API}/uploads/a%20b.webp</image:loc>`));
});

test('a thing of the lab has a page with its links, and is found once it has a text', async () => {
  build(content());
  const now = content();
  now.things = [thing(1, { name: 'Light & wall', links: [{ url: 'https://github.com/a/b', label: 'The code' }, { url: 'javascript:x()' }], picture: 'uploads/lab/1/a b.webp', pictureSize: { width: 1600, height: 900 } }), thing(2, { body: null })];
  await makeOne(now).refresh();
  const html = read('live/pages/coding-lab/thing-1.html');
  assert.deepEqual(problemsOf({ url: `${SITE}/coding-lab/thing-1`, html }), []);
  assert.match(html, /<title>Light &amp; wall, Coding Lab \| Khalid Ahammed<\/title>/);
  assert.match(html, /<a href="https:\/\/github\.com\/a\/b">The code<\/a>/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, new RegExp(`og:image" content="${SITE}/share/coding-lab.jpg"`));
  assert.match(html, /How it works/);
  assert.match(read('live/sitemap.xml'), /coding-lab\/thing-1<[\s\S]*uploads\/lab\/1\/a%20b\.webp/);
  assert.match(read('live/pages/coding-lab/thing-2.html'), /name="robots" content="noindex/);
  assert.doesNotMatch(read('live/sitemap.xml'), /thing-2/);
});

test('new words for a part of the site are on its page at once, with its own picture', async () => {
  build({ ...content(), things: [jump()] });
  const live = makeOne({ ...content(), things: [jump()] });
  assert.deepEqual((await live.refresh()).pages, {});
  const state = await makeOne({ ...content(), things: [jump({ name: 'Hop AI', description: 'Hop in front of your camera and it counts every one of them for you.' })] }).refresh();
  assert.deepEqual(Object.keys(state.pages), ['/coding-lab/jump']);
  const html = read('live/pages/coding-lab/jump.html');
  assert.match(html, /<h1>Hop AI<\/h1>[\s\S]*Hop in front of your camera[\s\S]*href="\/#jump"/);
  assert.match(html, new RegExp(`og:image" content="${SITE}/share/lab-jump.jpg"`));
  assert.doesNotMatch(read('live/sitemap.xml'), /coding-lab\/jump/);
});

test('a build that does not know the lab yet, and a server without it, both go on', async () => {
  build(content());
  const old = JSON.parse(read('pages/built.json'));
  delete old.things;
  delete old.cards.codingLab;
  put('pages/built.json', JSON.stringify(old));
  await makeOne({ ...content(), things: [jump(), thing(1)] }).refresh();
  for (const slug of ['jump', 'thing-1']) assert.match(read(`live/pages/coding-lab/${slug}.html`), new RegExp(`og:image" content="${SITE}/share/projects.jpg"`));
  assert.deepEqual((await makeOne(content()).refresh()).pages, {});
  assert.ok(!has('live/pages/coding-lab/jump.html'));
});

test('without the table of the lab the posts go on, and no page of the lab is taken down', async () => {
  build({ ...content(), things: [jump(), thing(1)] });
  const state = await makeOne({ posts: [post(1)], projects: content().projects, things: null }).refresh();
  assert.deepEqual(state.gone, ['/blog/post-2']);
  assert.ok(!has('live/gone/coding-lab'));
});

test('whatever the owner writes, a page has a title, a description and headings that fit', async () => {
  build(content());
  const now = content();
  now.posts.push(post(3, { title: 'x '.repeat(70).trim(), seoTitle: '', seoDescription: '', summary: 'Short', body: '<h3>First</h3><p>a</p><h2>Then</h2><h3>More</h3>' }));
  now.projects.push(project(3, { title: 'আলো', subtitle: '', overview: 'Ok' }), project(4, { title: 'A', subtitle: '', overview: '' }));
  now.things = [thing(1, { name: 'A', line: 'B', description: '', body: '<h3>Small first</h3><p>c</p>' })];
  await makeOne(now).refresh();
  for (const path of [pathOf('post', now.posts[2]), pathOf('project', now.projects[2]), pathOf('project', now.projects[3]), '/coding-lab/thing-1']) {
    assert.deepEqual(problemsOf({ url: SITE + path, html: read(`live/pages${decodeURI(path)}.html`) }), [], path);
  }
});

test('a thing that is hidden is gone, and a new address leads on', async () => {
  build({ ...content(), things: [thing(1), thing(2)] });
  const state = await makeOne({ ...content(), things: [thing(2, { slug: 'lamp', previousSlugs: ['thing-2'] })] }).refresh();
  assert.deepEqual([state.gone, state.moved], [['/coding-lab/thing-1'], ['/coding-lab/thing-2']]);
  assert.match(read('live/pages/coding-lab/thing-2.html'), new RegExp(`url=${SITE}/coding-lab/lamp"`));
});

test('a changed post replaces its page and keeps its date until it changes again', async () => {
  build(content());
  const now = content();
  now.posts[0].title = 'Another title for the first post';
  const live = makeOne(now);
  await live.refresh();
  const first = read('live/sitemap.xml');
  assert.match(read('live/pages/blog/post-1.html'), /<title>Another title for the first post \| Khalid Ahammed<\/title>/);
  assert.equal(first.split(`<loc>${SITE}/blog/post-1</loc>`).length, 2);
  await new Promise((done) => setTimeout(done, 5));
  await live.refresh();
  assert.equal(read('live/sitemap.xml'), first);
});

test('what is hidden, unpublished or deleted is gone, and back when it is back', async () => {
  build(content());
  const now = content();
  const [gonePost] = now.posts.splice(0, 1);
  now.projects.splice(1, 1);
  const live = makeOne(now);
  const state = await live.refresh();
  assert.deepEqual(state.gone, ['/blog/post-1', '/singleProject/app-2@2']);
  assert.ok(has('live/gone/blog/post-1') && has('live/gone/singleProject/app-2@2'));
  assert.doesNotMatch(read('live/sitemap.xml'), /post-1<|app-2@2/);
  assert.match(read('live/sitemap.xml'), /post-2<\/loc>/);
  now.posts.unshift(gonePost);
  await live.refresh();
  assert.ok(!has('live/gone/blog/post-1') && has('live/gone/singleProject/app-2@2'));
});

test('a new name leads from the old one, and a name taken back stays in place', async () => {
  build(content());
  const now = content();
  Object.assign(now.posts[0], { slug: 'new-name', previousSlugs: ['post-1'] });
  const live = makeOne(now);
  const state = await live.refresh();
  assert.deepEqual([state.moved, state.gone], [['/blog/post-1'], []]);
  const old = read('live/pages/blog/post-1.html');
  assert.match(old, new RegExp(`http-equiv="refresh" content="0; url=${SITE}/blog/new-name"`));
  assert.match(old, new RegExp(`rel="canonical" href="${SITE}/blog/new-name"`));
  assert.match(old, /og:title" content="Post number 1/);
  assert.doesNotMatch(read('live/sitemap.xml'), /post-1</);

  Object.assign(now.posts[0], { slug: 'post-1', previousSlugs: ['new-name'] });
  await live.refresh();
  assert.ok(!has('live/pages/blog/post-1.html'), 'the page of the build says it again');
  assert.match(read('live/pages/blog/new-name.html'), /url=https:\/\/khalidahammed\.com\/blog\/post-1"/);
});

test('a new build empties the folder', async () => {
  build(content());
  const now = content();
  now.posts.push(post(3));
  const live = makeOne(now);
  await live.refresh();
  assert.ok(has('live/pages/blog/post-3.html'));
  const kept = join(scratch, 'kept');
  cpSync(join(site, 'live'), kept, { recursive: true });
  build(now);
  cpSync(kept, join(site, 'live'), { recursive: true });
  await live.refresh();
  assert.ok(!has('live/pages/blog/post-3.html') && !has('live/sitemap.xml') && has('live/state.json'));
});

test('a database that does not answer changes nothing', async () => {
  build(content());
  const now = content();
  now.posts.push(post(3));
  await makeOne(now).refresh();
  const said = [];
  const broken = require('../utils/pages/live').makeLive({ folder: site, load: async () => { throw new Error('gone away'); }, log: { error: (...words) => said.push(words.join(' ')) } });
  assert.equal(await broken.refresh(), null);
  assert.match(said[0], /gone away/);
  assert.ok(has('live/pages/blog/post-3.html') && !has('live/gone'));
});

test('no name leaves the folder', async () => {
  build(content());
  const now = content();
  now.projects.push(...['../../x', 'a/b', '..', 'a\\b', 'a?b', '<b>'].map((value, i) => project(10 + i, { value })));
  now.posts.push(...['../x', 'a/b', 'A B', '..'].map((slug, i) => post(10 + i, { slug })));
  now.posts.push(post(20, { previousSlugs: ['../../y'] }));
  const state = await makeOne(now).refresh();
  assert.deepEqual(Object.keys(state.pages), ['/blog/post-20']);
  assert.ok(!existsSync(join(scratch, 'x')) && !has('x') && !has('y.html'));
});

test('only known tags and web addresses get into a page', () => {
  const html = plainHtml(
    '<p onclick="x()">A &amp; b</p><script>alert(1)</script><style>p{}</style><!-- c --><iframe src="x"></iframe><a href="javascript:alert(1)">l</a>' +
      '<a href="//evil.test">m</a><a href="https://a.test/?a=1&amp;b=2">n</a><img src="data:x" onerror="x()"><img src="/uploads/a.png" alt="A"> 1 < 2 <b',
    API
  );
  assert.doesNotMatch(html, /script|onclick|onerror|iframe|style|evil|data:|<!--/);
  assert.match(html, /<a href="https:\/\/a\.test\/\?a=1&amp;b=2">n<\/a>/);
  assert.match(html, new RegExp(`<img src="${API}/uploads/a.png" alt="A" loading="lazy" />`));
  assert.match(html, /1 &lt; 2 &lt;b$/);
  assert.equal(plainHtml('One <3\n\nTwo'), '<p>One &lt;3</p>\n<p>Two</p>');
});

test('a small cover is shown until the picture is drawn, and the picture is kept for a while', async () => {
  build(content());
  const now = content();
  mkdirSync(join(scratch, 'uploads'), { recursive: true });
  writeFileSync(join(scratch, 'uploads/c.jpg'), 'small');
  now.posts.push(post(3, { cover: 'uploads/c.jpg', coverSize: { width: 1600, height: 900 } }));
  const live = makeOne(now);
  await live.refresh();
  assert.match(read('live/pages/blog/post-3.html'), new RegExp(`og:image" content="${API}/uploads/c.jpg"`));

  const [{ name, title, cover }] = live.wanted();
  assert.deepEqual([title, cover], [now.posts[2].title, 'uploads/c.jpg']);
  for (const wrong of [Buffer.alloc(0), Buffer.from('<svg/>'), jpeg(1200, 600), jpeg(1200, 630, 301 * 1024), undefined, {}]) assert.equal(await live.keep(name, wrong), false);
  assert.equal(await live.keep('../../evil.jpg', jpeg()), false);
  assert.equal(await live.keep(name, jpeg()), true);
  assert.deepEqual(live.wanted(), []);
  const html = read('live/pages/blog/post-3.html');
  assert.match(html, new RegExp(`og:image" content="${SITE}/live/share/${name}"`));
  assert.deepEqual(problemsOf({ url: `${SITE}/blog/post-3`, html }), []);

  // Another title, another picture. The old one goes when no chat asks any more.
  now.posts[2].title = 'Post number 3 with another title';
  await live.refresh();
  assert.ok(has(`live/share/${name}`));
  utimesSync(join(site, 'live/share', name), new Date(0), new Date(0));
  await live.refresh();
  assert.ok(!has(`live/share/${name}`));
});

// The routes

test('the pictures are for the admin alone', async (t) => {
  const now = content();
  build(now);
  now.posts.push(post(3, { cover: 'uploads/c.jpg' }));
  posts.publicPosts = async () => now.posts;
  projects.publicProjects = async () => now.projects;
  lab.publicThings = async () => [];

  const app = express();
  app.use(express.json());
  app.use(cookieParser(env.cookieSecret));
  app.get('/session', giveSession);
  const { watch } = require('../utils/pages/live');
  app.use('/api/share', require('../routers/share'));
  const write = (admin) => [watch, (req, res) => { req.admin = admin; res.json({}); }];
  app.post('/admin', write({ id: 1 }));
  app.post('/visitor', write(undefined));
  app.use(require('../middlewares/errorHandler'));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const cookie = (await fetch(`${base}/session`)).headers.getSetCookie()[0].split(';')[0];
  const ask = (path, options = {}) => fetch(`${base}/api/share${path}`, { ...options, headers: { cookie, connection: 'close', ...options.headers } });
  const send = (name, body, type = 'image/jpeg') => ask(`/${name}`, { method: 'PUT', body, headers: { 'content-type': type } });

  for (const [path, method] of [['/', 'GET'], ['/x.jpg/cover', 'GET'], ['/x.jpg', 'PUT']]) assert.equal((await ask(path, { method, headers: { cookie: '' } })).status, 403, path);

  const answer = await ask('/');
  assert.equal(answer.headers.get('cache-control'), 'no-store');
  const [wanted, ...others] = (await answer.json()).result;
  assert.deepEqual(others, []);
  assert.deepEqual(Object.keys(wanted), ['name', 'kind', 'title', 'line', 'cover']);
  assert.equal(await (await ask(`/${wanted.name}/cover`)).text(), 'small');
  assert.equal((await ask('/other.jpg/cover')).status, 404);
  assert.equal((await send('other.jpg', jpeg())).status, 404);
  assert.equal((await send(wanted.name, jpeg(600, 315))).status, 400);
  assert.equal((await send(wanted.name, jpeg(), 'text/plain')).status, 400);
  assert.equal((await send(wanted.name, jpeg(1200, 630, 400 * 1024))).status, 413);
  assert.equal((await send(wanted.name, jpeg())).status, 200);
  assert.ok(has(`live/share/${wanted.name}`));
  assert.deepEqual((await (await ask('/')).json()).result, []);

  // A write of the admin renews the pages, a read that is a POST does not.
  const patience = () => new Promise((done) => setTimeout(done, 450));
  now.posts.push(post(4));
  await fetch(`${base}/visitor`, { method: 'POST' });
  await patience();
  assert.ok(!has('live/pages/blog/post-4.html'));
  await fetch(`${base}/admin`, { method: 'POST' });
  await patience();
  assert.ok(has('live/pages/blog/post-4.html'));
});

test('what another process is writing at this moment stays, an old half file goes', async () => {
  build({ posts: [], projects: [] });
  put('live/pages/blog/new.html.part', 'half');
  put('live/pages/blog/old.html.part', 'half');
  const old = new Date(Date.now() - 10 * 60 * 1000);
  utimesSync(join(site, 'live/pages/blog/old.html.part'), old, old);
  await makeOne({ posts: [post(1)], projects: [] }).refresh();
  assert.equal(has('live/pages/blog/new.html.part'), true);
  assert.equal(has('live/pages/blog/old.html.part'), false);
});
