'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { existsSync, mkdtempSync, readdirSync, rmSync } = require('fs');
const { tmpdir } = require('os');
const { join } = require('path');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';

// The uploads root is fixed when uploadPaths loads, so it is set first.
const scratch = mkdtempSync(join(tmpdir(), 'lab-'));
process.env.UPLOADS_DIR = join(scratch, 'uploads');

const express = require('express');
const cookieParser = require('cookie-parser');
const env = require('../config/env');
const db = require('../models');
const errorHandler = require('../middlewares/errorHandler');
const { publicThings } = require('../controllers/lab');
const { giveSession } = require('./support/adminAccount');
const oneAfterTheOther = require('./support/oneAfterTheOther');
const { standIn } = require('./support/postTable');

// The coding lab over a real socket. Only the table is a stand-in.

oneAfterTheOther(db.sequelize);
const table = standIn(db.LabThing);
db.LabThing.prototype.update = async function update(values) {
  this.set(values);
  Object.assign(await table.row(this.id), this.dataValues, { updatedAt: new Date() });
  return this;
};
db.LabThing.prototype.destroy = async function destroy() {
  await db.LabThing.destroy({ where: { id: this.id } });
};

const app = express();
app.use(express.json());
app.use(cookieParser(env.cookieSecret));
app.get('/session', giveSession);
app.use('/api/lab', require('../routers/lab'));
app.use(errorHandler);

const server = http.createServer(app);
let origin;
let cookie;
test.before(async () => {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${server.address().port}`;
  const answer = await fetch(`${origin}/session`);
  cookie = answer.headers.getSetCookie().map((one) => one.split(';')[0]).join('; ');
});
test.after(() => {
  server.close();
  rmSync(scratch, { recursive: true, force: true });
});

const ask = async (method, path, body, { signedIn = true } = {}) => {
  const answer = await fetch(`${origin}/api/lab${path}`, {
    method,
    headers: { ...(signedIn && { cookie }), ...(body && !(body instanceof FormData) && { 'content-type': 'application/json' }) },
    body: body instanceof FormData ? body : body && JSON.stringify(body),
  });
  return { status: answer.status, headers: answer.headers, ...(await answer.json()) };
};
const visitor = () => ask('GET', '', undefined, { signedIn: false });

const BUILT_IN = ['jump', 'agents'];
let jump;
const own = async (name = 'Ray marcher', line = 'Move the light.') => (await ask('POST', '', { name, line })).result;
test.beforeEach(async () => {
  await table.clear();
  for (const [displayOrder, builtin] of BUILT_IN.entries()) {
    const id = await table.add({ slug: builtin, builtin, name: builtin, line: `The ${builtin}`, hidden: false, displayOrder, shownAt: new Date() });
    if (builtin === 'jump') jump = id;
  }
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAC0lEQVR42mNgQAcAABIAAeRVjecAAAAASUVORK5CYII=', 'base64');
const form = (bytes, name = 'p.png', field = 'labPicture') => {
  const data = new FormData();
  data.append(field, new Blob([bytes], { type: 'image/png' }), name);
  return data;
};
const filesOf = (id) => {
  const folder = join(process.env.UPLOADS_DIR, 'lab', String(id));
  return existsSync(folder) ? readdirSync(folder) : [];
};

test('a visitor sees what is shown, in order, and nothing that is for the owner', async () => {
  const thing = await own();
  assert.deepEqual((await visitor()).result.map(({ slug }) => slug), BUILT_IN, 'a new one is hidden');
  await ask('PATCH', `/${thing.id}`, { hidden: false });
  const { result } = await visitor();
  assert.deepEqual(result.map(({ slug }) => slug), [...BUILT_IN, 'ray-marcher']);
  for (const field of ['hidden', 'displayOrder', 'shownAt']) assert.ok(!(field in result[2]), field);
});

test('everything else needs the owner', async () => {
  const { id } = await own();
  for (const [method, path, body] of [
    ['GET', '/admin'], ['POST', '', { name: 'X' }], ['PATCH', '/order', { order: [] }], ['PATCH', `/${id}`, { name: 'X' }],
    ['DELETE', `/${id}`, { name: 'Ray marcher' }], ['POST', `/${id}/picture`, form(PNG)], ['DELETE', `/${id}/picture`],
  ]) {
    assert.equal((await ask(method, path, body, { signedIn: false })).status, 403, `${method} ${path}`);
  }
  assert.deepEqual(filesOf(id), [], 'nothing was stored');
  assert.equal((await ask('GET', '/admin')).result.length, 3);
  assert.match((await ask('GET', '/admin')).headers.get('cache-control'), /no-store/);
});

test('a name gives the address, and two with one name get two', async () => {
  const [a, b, c] = [await own('Ray marcher'), await own('Ray  marcher!'), await own('আলো')];
  assert.deepEqual([a.slug, b.slug, c.slug], ['ray-marcher', 'ray-marcher-2', 'thing']);
  assert.equal((await own('Jump')).slug, 'jump-2', 'a part of the site keeps its address');
  assert.equal((await own('Code')).slug, 'code-2');
  for (const name of ['', '   ', '\u200b', null, 7, 'x'.repeat(61)]) assert.equal((await ask('POST', '', { name })).status, 400, String(name));
});

test('the address follows the name until a visitor could see it, and an old one leads on', async () => {
  const { id } = await own('Ray');
  assert.equal((await ask('PATCH', `/${id}`, { name: 'Light' })).result.slug, 'light');
  assert.deepEqual((await ask('PATCH', `/${id}`, { hidden: false })).result.previousSlugs, []);
  assert.equal((await ask('PATCH', `/${id}`, { name: 'Lamp' })).result.slug, 'light', 'links to it exist now');
  const moved = (await ask('PATCH', `/${id}`, { slug: 'The Lamp' })).result;
  assert.deepEqual([moved.slug, moved.previousSlugs], ['the-lamp', ['light']]);
  assert.equal((await own('Light')).slug, 'light-2', 'an address that leads on is taken');
  const back = (await ask('PATCH', `/${id}`, { slug: 'light' })).result;
  assert.deepEqual([back.slug, back.previousSlugs], ['light', ['the-lamp']]);
});

test('an address of something else is refused', async () => {
  const [a, b] = [await own('One'), await own('Two')];
  for (const slug of ['one', 'jump', 'code', 'new']) assert.equal((await ask('PATCH', `/${b.id}`, { slug })).status, 409, slug);
  assert.equal((await ask('PATCH', `/${b.id}`, { slug: '///' })).status, 400);
  assert.equal((await ask('PATCH', `/${a.id}`, { slug: 'one' })).status, 200, 'its own is fine');
});

test('without its line it stays hidden', async () => {
  const { result } = await ask('POST', '', { name: 'Bare' });
  assert.equal((await ask('PATCH', `/${result.id}`, { hidden: false })).status, 400);
  assert.equal((await ask('PATCH', `/${result.id}`, { hidden: false, line: 'Now it says something.' })).status, 200);
  assert.equal((await ask('PATCH', `/${result.id}`, { line: ' ' })).status, 400, 'nor can the line go while it is shown');
  assert.equal((await ask('PATCH', `/${result.id}`, { line: '', hidden: true })).status, 200);
});

test('a part of the site changes its words and its place, and nothing that would break it', async () => {
  for (const fields of [{ slug: 'hop' }, { body: '<p>x</p>' }, { links: [] }]) {
    assert.equal((await ask('PATCH', `/${jump}`, fields)).status, 400, JSON.stringify(fields));
  }
  assert.equal((await ask('DELETE', `/${jump}`, { name: 'jump' })).status, 400);
  const { result } = await ask('PATCH', `/${jump}`, { name: 'Hop', line: 'Higher.', description: 'A hop.', hidden: true });
  assert.deepEqual([result.slug, result.name, result.hidden], ['jump', 'Hop', true]);
  assert.deepEqual((await visitor()).result.map(({ slug }) => slug), ['agents']);
  assert.deepEqual((await publicThings()).map(({ slug }) => slug), BUILT_IN, 'its address still opens');
});

test('the text holds no code and the links are links', async () => {
  const { id } = await own();
  const { result } = await ask('PATCH', `/${id}`, {
    body: '<h1>How</h1><p onclick="x()">It <b>works</b><script>alert(1)</script> <a href="javascript:x()">here</a></p><iframe src="https://a.b"></iframe>',
    links: [{ url: 'github.com/a/b' }, { url: 'https://youtu.be/abc', label: 'See it move' }],
  });
  assert.equal(result.body, '<h2>How</h2><p>It <strong>works</strong> here</p>');
  assert.deepEqual(result.links, [{ url: 'https://github.com/a/b' }, { url: 'https://youtu.be/abc', label: 'See it move' }]);
  for (const links of ['x', [{ url: 'javascript:alert(1)' }], [{ url: 'https://a.b' }, { url: 'https://a.b' }], Array(9).fill({ url: 'https://a.b' })]) {
    assert.equal((await ask('PATCH', `/${id}`, { links })).status, 400, JSON.stringify(links).slice(0, 60));
  }
});

test('what the route does not know is refused', async () => {
  const { id } = await own();
  for (const fields of [{ id: 9 }, { builtin: 'jump' }, { picture: 'uploads/x' }, { displayOrder: 1 }, { previousSlugs: [] }, { shownAt: null }]) {
    assert.equal((await ask('PATCH', `/${id}`, fields)).status, 400, JSON.stringify(fields));
  }
  assert.equal((await ask('PATCH', `/${id}`, { hidden: 'no' })).status, 400);
  for (const wrong of ['0', '-1', '1e0', 'abc']) assert.equal((await ask('PATCH', `/${wrong}`, { name: 'X' })).status, 400, wrong);
  assert.equal((await ask('PATCH', '/999', { name: 'X' })).status, 404);
});

test('an order holds every thing once', async () => {
  const { id } = await own();
  const ids = (await ask('GET', '/admin')).result.map((one) => one.id);
  const order = [id, ...ids.filter((one) => one !== id).reverse()];
  assert.equal((await ask('PATCH', '/order', { order })).status, 200);
  assert.deepEqual((await ask('GET', '/admin')).result.map((one) => one.id), order);
  for (const wrong of [undefined, 'x', ids.slice(1), [...ids.slice(1), ids[1]], [...ids, 99], ids.map(String)]) {
    assert.equal((await ask('PATCH', '/order', { order: wrong })).status, 409, JSON.stringify(wrong));
  }
});

test('a picture is checked by its bytes, and the one before is deleted', async () => {
  const { id } = await own();
  const first = (await ask('POST', `/${id}/picture`, form(PNG))).result;
  assert.match(first.picture, new RegExp(`^uploads/lab/${id}/labPicture_[0-9a-f]{32}\\.png$`));
  assert.deepEqual(first.pictureSize, { width: 2, height: 1 });
  const second = (await ask('POST', `/${id}/picture`, form(PNG))).result;
  assert.deepEqual(filesOf(id), [second.picture.split('/').pop()]);

  assert.equal((await ask('POST', `/${id}/picture`, form(Buffer.from('<html><script>')))).status, 400);
  assert.equal((await ask('POST', '/999/picture', form(PNG))).status, 404);
  assert.equal(existsSync(join(process.env.UPLOADS_DIR, 'lab', '999')), false);
  assert.equal(filesOf(id).length, 1, 'a refused one leaves nothing behind');

  assert.deepEqual([(await ask('DELETE', `/${id}/picture`)).result.picture, filesOf(id)], [null, []]);
});

test('deleting asks for the name and takes the picture along', async () => {
  const { id } = await own();
  assert.equal((await ask('POST', `/${id}/picture`, form(PNG))).status, 200);
  for (const name of [undefined, '', 'ray marcher']) assert.equal((await ask('DELETE', `/${id}`, { name })).status, 400, String(name));
  assert.equal((await ask('DELETE', `/${id}`, { name: 'Ray marcher' })).status, 200);
  assert.deepEqual([filesOf(id), (await ask('GET', '/admin')).result.length], [[], 2]);
});

test('two changes at once both hold', async () => {
  const { id } = await own();
  await Promise.all([ask('PATCH', `/${id}`, { line: 'A new line.' }), ask('PATCH', `/${id}`, { description: 'A new description.' })]);
  const { line, description } = (await ask('GET', '/admin')).result.find((one) => one.id === id);
  assert.deepEqual([line, description], ['A new line.', 'A new description.']);
});
