'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  readdirSync,
  chmodSync,
  rmSync,
} = require('fs');
const { tmpdir } = require('os');
const { join, dirname } = require('path');

process.env.ADMIN_SECRET ||= 'test-admin-secret-that-is-long-enough-for-the-check';
process.env.COOKIE_SECRET ||= 'test-cookie-secret-that-is-long-enough-and-differs';
process.env.REMOTE_CLIENT_APP ||= 'http://localhost:5173';

// The uploads root is fixed when uploadPaths loads, so it is set first.
const scratch = mkdtempSync(join(tmpdir(), 'project-writes-'));
process.env.UPLOADS_DIR = join(scratch, 'uploads');

const express = require('express');
const cookieParser = require('cookie-parser');
const env = require('../config/env');
const db = require('../models');
const router = require('../routers/projects');
const upload = require('../middlewares/uploadFile');
const errorHandler = require('../middlewares/errorHandler');
const { giveSession } = require('./support/adminAccount');

// The admin's project routes: the real router, middlewares and controllers over
// a real socket, because an upload is a stream. Only the table is a stand-in.

const table = new Map();
const queries = [];

const instance = (row) => db.projects.build({ ...row }, { isNewRecord: false });

db.projects.findOne = async ({ where, order, transaction, lock }) => {
  if (order) return null;
  queries.push(['findOne', where.id]);
  assert.ok(!transaction || lock, 'a read inside a change locks its row');
  const row = table.get(String(where.id));
  const read = row ? instance(row) : null;
  // Long enough for a second request to read the same row.
  await new Promise((resolve) => setTimeout(resolve, 5));
  return read;
};
// One after the other, which is what the lock on a row comes down to.
let turn = Promise.resolve();
db.projects.sequelize.transaction = (work) => {
  const mine = turn.then(() => work({}));
  turn = mine.catch(() => {});
  return mine;
};
db.projects.update = async (values, { where }) => {
  queries.push(['update', where.id]);
  Object.assign(table.get(String(where.id)), values);
  return [1];
};
db.projects.create = async (values) => {
  const row = seed(table.size + 1, db.projects.build(values).get());
  return instance(row);
};
// What save() and destroy() come down to.
db.projects.prototype.save = async function save() {
  queries.push(['save', this.id]);
  Object.assign(table.get(String(this.id)), this.get());
  return this;
};
db.projects.prototype.destroy = async function destroy() {
  queries.push(['destroy', this.id]);
  table.delete(String(this.id));
};

const app = express();
app.use(express.json());
app.use(cookieParser(env.cookieSecret));
app.get('/session', giveSession);
app.use('/api/projects', router);
// The storage on its own, as a route that forgot the id check would use it.
app.put('/unchecked/:id', upload.fields([{ name: 'bannerImg', maxCount: 1 }]), (req, res) =>
  res.json({ stored: true })
);
app.use(errorHandler);

const PNG = Buffer.alloc(24);
PNG.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
PNG.write('IHDR', 12, 'ascii');
const MP4 = Buffer.alloc(24);
MP4.writeUInt32BE(24, 0);
MP4.write('ftypisom', 4, 'ascii');

const uploads = (...parts) => join(scratch, 'uploads', ...parts);
const onDisk = (stored) => existsSync(join(scratch, stored));

const store = (stored, bytes = PNG) => {
  const path = join(scratch, stored);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  return stored;
};

// Every file under the uploads root, as stored paths.
const stored = () =>
  existsSync(uploads())
    ? readdirSync(uploads(), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name).slice(scratch.length + 1))
        .sort()
    : [];

const item = (id, url) => ({ id, url, serverContent: {} });

const seed = (id, media = {}) => {
  table.set(String(id), {
    id,
    title: `Project ${id}`,
    value: `project-${id}`,
    category: 'WebApp',
    subtitle: 'A subtitle',
    overview: 'An overview.',
    role: JSON.stringify(['Developer']),
    siteLink: null,
    designLink: null,
    codeLink: null,
    date: '2026',
    locationYear: '2026',
    techStack: '[]',
    bannerImg: null,
    videos: '[]',
    thumbnailContents: '[]',
    sliderContents: '[]',
    displayOrder: 0,
    ...media,
  });
  return table.get(String(id));
};

let server;
let base;
let cookie;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const session = await fetch(`${base}/session`);
  cookie = session.headers.getSetCookie()[0].split(';')[0];
});

test.beforeEach(() => {
  table.clear();
  queries.length = 0;
  rmSync(uploads(), { recursive: true, force: true });
});

test.after(() => {
  server.closeAllConnections();
  server.close();
  rmSync(scratch, { recursive: true, force: true });
});

const form = (files = {}, fields = {}) => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  for (const [name, list] of Object.entries(files)) {
    for (const bytes of list) body.append(name, new Blob([bytes]), `${name}.bin`);
  }
  return body;
};

const send = async (method, path, body, { signedIn = true } = {}) => {
  const json = body !== undefined && !(body instanceof FormData);
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(signedIn ? { cookie } : {}),
      ...(json ? { 'content-type': 'application/json' } : {}),
    },
    body: json ? JSON.stringify(body) : body,
  });
  return { status: response.status, body: await response.json() };
};

const BAD_ID = { status: 400, body: { msg: 'Please Enter the correct project Id!' } };

// Not ids: words, signs, fractions, and the spellings Number() or MySQL would
// still read as project 7.
const MALFORMED = [
  'abc',
  '7abc',
  '-7',
  '+7',
  '7.0',
  '7e0',
  '0x7',
  '007',
  '%207',
  '7%20',
  '0',
  '99999999999999999999',
];

const ROUTES_BY_ID = [
  ['PUT', '/update-content', () => form({ bannerImg: [PNG] })],
  ['PUT', '/update-content', () => ({ siteLink: 'https://example.com' })],
  ['PATCH', '/edit-contents', () => form({ bannerImg: [PNG] }, { mode: 'bannerImg' })],
  ['PATCH', '/edit-infos', () => ({ title: 'Renamed' })],
  ['PATCH', '/order-contents', () => ({ mode: 'videos', order: [] })],
  ['PATCH', '/delete-contents', () => ({ mode: 'bannerImg' })],
  ['DELETE', '/delete', () => undefined],
];

test('a malformed project id is refused before anything is read or written', async () => {
  for (const [method, path, body] of ROUTES_BY_ID) {
    for (const id of MALFORMED) {
      seed(7, { bannerImg: store('uploads/projects/7/bannerImg/kept.png') });
      queries.length = 0;

      const answer = await send(method, `/api/projects${path}/${id}`, body());
      const what = `${method} ${path}/${id}`;

      assert.deepEqual(answer, BAD_ID, what);
      assert.deepEqual(queries, [], `${what} reached the table`);
      assert.deepEqual(stored(), ['uploads/projects/7/bannerImg/kept.png'], what);
      assert.equal(table.has('7'), true, what);
    }
  }
});

test('the refusal reaches the caller however large the upload is', async () => {
  const large = Buffer.alloc(12 * 1024 * 1024);
  PNG.copy(large);

  const answer = await send('PUT', '/api/projects/update-content/abc', form({ bannerImg: [large] }));

  assert.deepEqual(answer, BAD_ID);
  assert.deepEqual(stored(), []);
});

test('the upload storage refuses a malformed id by itself', async () => {
  for (const id of MALFORMED) {
    const answer = await send('PUT', `/unchecked/${id}`, form({ bannerImg: [PNG] }));

    assert.equal(answer.status, 400, id);
    assert.deepEqual(stored(), [], id);
  }
});

test('a well-formed id reaches its route, and an id with no project is a 400', async () => {
  seed(7);

  const renamed = await send('PATCH', '/api/projects/edit-infos/7', { title: 'Renamed' });
  assert.equal(renamed.status, 200);
  assert.equal(table.get('7').title, 'Renamed');

  const missing = await send('PUT', '/api/projects/update-content/8', form({ bannerImg: [PNG] }));
  assert.deepEqual(missing, BAD_ID);
  assert.deepEqual(stored(), []);
});

test('without a session the answer is 403, whatever the id', async () => {
  for (const [method, path, body] of ROUTES_BY_ID) {
    for (const id of ['7', 'abc']) {
      const answer = await send(method, `/api/projects${path}/${id}`, body(), { signedIn: false });

      assert.equal(answer.status, 403, `${method} ${path}/${id}`);
      assert.deepEqual(queries, []);
      assert.deepEqual(stored(), []);
    }
  }
});

test('a content update removes the media it replaces, and only that', async () => {
  const before = seed(7, {
    bannerImg: store('uploads/projects/7/bannerImg/old.png'),
    sliderContents: JSON.stringify([
      item('1@1', store('uploads/projects/7/sliderContents/old-a.png')),
      item('2@1', store('uploads/Legacy Title/sliderContents/old-b.png')),
    ]),
    thumbnailContents: JSON.stringify([
      item('1@2', store('uploads/projects/7/thumbnailContents/kept.png')),
    ]),
    videos: JSON.stringify([item('1@3', store('uploads/projects/7/videos/kept.mp4', MP4))]),
  });
  const { thumbnailContents, videos } = before;
  // Another project's files are never this request's to remove.
  seed(8, { bannerImg: store('uploads/projects/8/bannerImg/other.png') });

  const answer = await send(
    'PUT',
    '/api/projects/update-content/7',
    form({ bannerImg: [PNG], sliderContents: [PNG, PNG] })
  );
  assert.equal(answer.status, 200);

  const row = table.get('7');
  const slides = JSON.parse(row.sliderContents).map((slide) => slide.url);

  assert.match(row.bannerImg, /^uploads\/projects\/7\/bannerImg\/bannerImg_[0-9a-f]{32}\.png$/);
  assert.equal(slides.length, 2);
  assert.equal(row.thumbnailContents, thumbnailContents);
  assert.equal(row.videos, videos);

  assert.deepEqual(
    stored(),
    [
      row.bannerImg,
      ...slides,
      'uploads/projects/7/thumbnailContents/kept.png',
      'uploads/projects/7/videos/kept.mp4',
      'uploads/projects/8/bannerImg/other.png',
    ].sort()
  );
});

test('every media field is replaced the same way', async () => {
  seed(7, {
    videos: JSON.stringify([item('1@1', store('uploads/projects/7/videos/old.mp4', MP4))]),
    thumbnailContents: JSON.stringify([
      item('1@2', store('uploads/projects/7/thumbnailContents/old.png')),
    ]),
  });

  const answer = await send(
    'PUT',
    '/api/projects/update-content/7',
    form({ videos: [MP4], thumbnailContents: [PNG] })
  );
  assert.equal(answer.status, 200);

  const row = table.get('7');
  const now = [...JSON.parse(row.videos), ...JSON.parse(row.thumbnailContents)].map((x) => x.url);

  assert.equal(now.length, 2);
  assert.deepEqual(stored(), now.sort());
  // The answer carries each list as a list, as the edit route's does.
  for (const field of ['videos', 'thumbnailContents']) {
    assert.deepEqual(answer.body.result[field], JSON.parse(row[field]), field);
  }
});

test('an update with no files removes nothing', async () => {
  seed(7, { bannerImg: store('uploads/projects/7/bannerImg/kept.png') });

  const answer = await send('PUT', '/api/projects/update-content/7', {
    siteLink: 'https://example.com',
    techStack: ['React'],
  });

  assert.equal(answer.status, 200);
  assert.equal(table.get('7').siteLink, 'https://example.com');
  assert.deepEqual(stored(), ['uploads/projects/7/bannerImg/kept.png']);
});

test('when the row cannot be saved, the old media stays and the new is discarded', async (t) => {
  seed(7, {
    bannerImg: store('uploads/projects/7/bannerImg/old.png'),
    sliderContents: JSON.stringify([
      item('1@1', store('uploads/projects/7/sliderContents/old.png')),
    ]),
  });
  t.mock.method(db.projects, 'update', async () => {
    throw new Error('connection lost');
  });
  t.mock.method(console, 'error', () => {});

  const answer = await send(
    'PUT',
    '/api/projects/update-content/7',
    form({ bannerImg: [PNG], sliderContents: [PNG] })
  );

  assert.equal(answer.status, 500);
  assert.equal(table.get('7').bannerImg, 'uploads/projects/7/bannerImg/old.png');
  assert.deepEqual(stored(), [
    'uploads/projects/7/bannerImg/old.png',
    'uploads/projects/7/sliderContents/old.png',
  ]);
});

test('a row that points outside the uploads folder removes nothing there', async () => {
  const outside = join(scratch, 'outside.png');
  writeFileSync(outside, PNG);
  seed(7, {
    bannerImg: '../outside.png',
    sliderContents: JSON.stringify([item('1@1', outside), item('2@1', null), 'not an item']),
    thumbnailContents: 'not json',
  });

  const answer = await send(
    'PUT',
    '/api/projects/update-content/7',
    form({ bannerImg: [PNG], sliderContents: [PNG], thumbnailContents: [PNG] })
  );

  assert.equal(answer.status, 200);
  assert.equal(existsSync(outside), true);
  assert.equal(stored().length, 3);
});

// Root ignores directory permissions, so there is nothing to observe as root.
const canDenyUnlink = process.platform !== 'win32' && process.getuid?.() !== 0;

test(
  'a replaced file that will not delete is logged, and the update still stands',
  { skip: !canDenyUnlink },
  async (t) => {
    const locked = dirname(join(scratch, store('uploads/locked/old.png')));
    seed(7, { bannerImg: 'uploads/locked/old.png' });
    chmodSync(locked, 0o555);
    t.after(() => chmodSync(locked, 0o755));
    const logged = t.mock.method(console, 'error', () => {});

    const answer = await send('PUT', '/api/projects/update-content/7', form({ bannerImg: [PNG] }));

    assert.equal(answer.status, 200);
    const { bannerImg } = table.get('7');
    assert.notEqual(bannerImg, 'uploads/locked/old.png');
    assert.equal(onDisk(bannerImg), true);
    assert.equal(logged.mock.callCount(), 1);
    assert.match(logged.mock.calls[0].arguments.join(' '), /uploads\/locked\/old\.png/);
  }
);

const FIELDS = ['bannerImg', 'videos', 'sliderContents', 'thumbnailContents'];
const bytesOf = (field) => (field === 'videos' ? MP4 : PNG);

// Project 7 with one stored file in every media column.
const seedMedia = () => {
  const paths = Object.fromEntries(
    FIELDS.map((field) => [field, store(`uploads/projects/7/${field}/old.bin`, bytesOf(field))])
  );
  const { bannerImg, ...lists } = paths;
  seed(7, {
    bannerImg,
    ...Object.fromEntries(
      Object.entries(lists).map(([field, path]) => [field, JSON.stringify([item(`1@${field}`, path)])])
    ),
  });
  return paths;
};

const refuseWrites = (t) => {
  for (const name of ['save', 'destroy']) {
    t.mock.method(db.projects.prototype, name, async () => {
      throw new Error('the table is read only');
    });
  }
  t.mock.method(console, 'error', () => {});
};

test('a change the table refuses leaves every file on the disk', async (t) => {
  refuseWrites(t);

  for (const field of FIELDS) {
    const contentId = `1@${field}`;
    for (const [method, path, body] of [
      ['PATCH', '/edit-contents', form({ [field]: [bytesOf(field)] }, { mode: field, contentId, replaceItem: 'true' })],
      ['PATCH', '/delete-contents', { mode: field, contentId }],
      ['DELETE', '/delete', { name: 'Project 7' }],
    ]) {
      rmSync(uploads(), { recursive: true, force: true });
      const paths = seedMedia();
      const before = { ...table.get('7') };

      const answer = await send(method, `/api/projects${path}/7`, body);

      assert.equal(answer.status, 500, `${path} ${field}`);
      assert.deepEqual(stored(), Object.values(paths).sort(), `${path} ${field}`);
      assert.deepEqual(table.get('7'), before, `${path} ${field}`);
    }
  }
});

test('a replaced or deleted item takes only its own file along', async () => {
  for (const field of FIELDS) {
    const contentId = `1@${field}`;

    rmSync(uploads(), { recursive: true, force: true });
    let { [field]: gone, ...kept } = seedMedia();
    const files = form({ [field]: [bytesOf(field)] }, { mode: field, contentId, replaceItem: 'true' });
    const replaced = await send('PATCH', '/api/projects/edit-contents/7', files);
    assert.equal(replaced.status, 200, field);
    assert.equal(onDisk(gone), false, field);
    const now = field === 'bannerImg' ? table.get('7').bannerImg : JSON.parse(table.get('7')[field])[0].url;
    assert.deepEqual(stored(), [...Object.values(kept), now].sort(), field);

    rmSync(uploads(), { recursive: true, force: true });
    ({ [field]: gone, ...kept } = seedMedia());
    const removed = await send('PATCH', '/api/projects/delete-contents/7', { mode: field, contentId });
    assert.equal(removed.status, 200, field);
    assert.deepEqual(stored(), Object.values(kept).sort(), field);
    assert.equal(table.get('7')[field], field === 'bannerImg' ? null : '[]');
  }
});

test('an item that is not there replaces nothing and keeps no upload', async () => {
  const paths = seedMedia();
  const before = { ...table.get('7') };

  const files = form({ sliderContents: [PNG] }, { mode: 'sliderContents', contentId: 'gone', replaceItem: 'true' });
  const answer = await send('PATCH', '/api/projects/edit-contents/7', files);

  assert.equal(answer.status, 400);
  assert.deepEqual(stored(), Object.values(paths).sort());
  assert.deepEqual(table.get('7'), before);
});

test('a deleted project takes all its files along, even with a broken media column', async () => {
  seedMedia();
  table.get('7').videos = 'not json';

  const answer = await send('DELETE', '/api/projects/delete/7', { name: 'Project 7' });

  assert.equal(answer.status, 200);
  assert.equal(table.has('7'), false);
  assert.deepEqual(stored(), ['uploads/projects/7/videos/old.bin']);
});

test('a project is deleted only with its name', async () => {
  for (const [title, bodies] of [
    ['Project 7', [undefined, {}, { name: '' }, { name: '  ' }, { name: null }, { name: ['Project 7'] }, { name: 'project 7' }]],
    ['', [undefined, {}, { name: '' }, { name: null }]],
    ['  ', [{ name: '' }, { name: '  ' }]],
  ]) {
    for (const body of bodies) {
      const paths = seedMedia();
      table.get('7').title = title;

      const answer = await send('DELETE', '/api/projects/delete/7', body);

      assert.equal(answer.status, 400, JSON.stringify([title, body]));
      assert.equal(table.has('7'), true);
      assert.deepEqual(stored(), Object.values(paths).sort());
    }
  }

  // Spaces around it are no other name.
  seed(7, { title: 'Project 7 ' });
  const answer = await send('DELETE', '/api/projects/delete/7', { name: 'Project 7' });
  assert.equal(answer.status, 200);
  assert.equal(table.has('7'), false);
});

test('a title or subtitle cannot be emptied, and nothing required can be null', async () => {
  const before = { ...seed(7) };

  for (const body of [
    { title: '' },
    { title: '   ' },
    { title: null },
    { subtitle: '' },
    { title: 'Fine', subtitle: ' ' },
    { overview: null },
    { date: null },
    { locationYear: null },
  ]) {
    const answer = await send('PATCH', '/api/projects/edit-infos/7', body);
    assert.equal(answer.status, 400, JSON.stringify(body));
    assert.deepEqual(table.get('7'), before);
  }

  // Links alone can still be saved and cleared.
  const answer = await send('PATCH', '/api/projects/edit-infos/7', { siteLink: '', codeLink: null });
  assert.equal(answer.status, 200);
});

const PROJECT = {
  title: 'A new project',
  subtitle: 'A subtitle',
  overview: 'An overview.',
  role: ['Developer'],
  date: '2026',
  locationYear: '2026',
};

test('text longer than its column is refused with the name of the field', async () => {
  const before = { ...seed(7) };
  const long = 'x'.repeat(256);

  for (const field of ['title', 'subtitle', 'category', 'date', 'locationYear', 'siteLink', 'designLink', 'codeLink']) {
    const answer = await send('PATCH', '/api/projects/edit-infos/7', { [field]: long });
    assert.equal(answer.status, 400, field);
    assert.match(answer.body.msg, new RegExp(`"${field}".*255`));
  }
  for (const body of [
    { overview: 'ক'.repeat(21846) },
    { role: ['x'.repeat(65535)] },
    { techStack: ['x'.repeat(65535)] },
  ]) {
    const answer = await send('PATCH', '/api/projects/edit-infos/7', body);
    assert.equal(answer.status, 400);
    assert.match(answer.body.msg, new RegExp(`"${Object.keys(body)[0]}"`));
  }
  assert.deepEqual(table.get('7'), before);

  const created = await send('POST', '/api/projects/create', { ...PROJECT, title: long });
  assert.equal(created.status, 400);
  assert.equal(table.size, 1);

  // The column counts characters, not the halves of an emoji.
  const answer = await send('PATCH', '/api/projects/edit-infos/7', { title: '🚀'.repeat(255) });
  assert.equal(answer.status, 200);
});

test('a new project gets an address made from its title, a renamed one keeps its own', async () => {
  const created = await send('POST', '/api/projects/create', { ...PROJECT, title: '🚀 Shop: 50% faster / A?B#C' });
  assert.equal(created.status, 200);
  assert.equal(created.body.initialInfos.value, 'shop-50-faster-a-b-c');
  assert.equal(created.body.initialInfos.title, '🚀 Shop: 50% faster / A?B#C');

  seed(7, { value: 'odd: 50%' });
  await send('PATCH', '/api/projects/edit-infos/7', { title: 'Renamed' });
  assert.equal(table.get('7').value, 'odd: 50%');
});

test('a broken media column refuses an upload before the row is saved', async (t) => {
  t.mock.method(console, 'error', () => {});
  const paths = seedMedia();
  table.get('7').videos = 'not json';
  const before = { ...table.get('7') };

  const answer = await send('PATCH', '/api/projects/edit-contents/7', form({ bannerImg: [PNG] }, { mode: 'bannerImg' }));

  assert.equal(answer.status, 500);
  assert.deepEqual(table.get('7'), before);
  assert.deepEqual(stored(), Object.values(paths).sort());
});

test('more links are saved, answered as a list, and cleared again', async () => {
  seed(7, { links: null });
  const links = [{ url: 'https://youtu.be/1', label: 'The demo' }, { url: 'https://www.facebook.com/page' }];
  const read = async () => (await (await fetch(`${base}/api/projects/7`)).json()).result.links;

  for (const [method, path] of [['PATCH', '/edit-infos'], ['PUT', '/update-content']]) {
    const answer = await send(method, `/api/projects${path}/7`, { links });
    assert.equal(answer.status, 200);
    assert.deepEqual(answer.body.result.links, links);
    assert.equal(table.get('7').links, JSON.stringify(links));
    assert.deepEqual(await read(), links);

    const cleared = await send(method, `/api/projects${path}/7`, { links: [] });
    assert.deepEqual(cleared.body.result.links, []);
    assert.equal(table.get('7').links, null);
  }

  // A row from before the column, or a broken one, has no links.
  for (const value of [undefined, null, 'not json', '{}']) {
    table.get('7').links = value;
    assert.deepEqual(await read(), []);
  }
});

test('the pictures of a project take the order asked for, and none gets lost', async () => {
  const slides = [item('a', 'uploads/a.png'), item('b', 'uploads/b.png'), item('c', 'uploads/c.png')];
  const row = seed(9, { sliderContents: JSON.stringify(slides) });
  const order = (body) => send('PATCH', '/api/projects/order-contents/9', body);

  const { status, body } = await order({ mode: 'sliderContents', order: ['c', 'a', 'b'] });
  assert.equal(status, 200);
  assert.deepEqual(body.result.map(({ id }) => id), ['c', 'a', 'b']);
  assert.deepEqual(JSON.parse(row.sliderContents), [slides[2], slides[0], slides[1]]);

  for (const bad of [
    { mode: 'sliderContents', order: ['a', 'b'] },
    { mode: 'sliderContents', order: ['a', 'b', 'b'] },
    { mode: 'sliderContents', order: ['a', 'b', 'x'] },
    { mode: 'sliderContents', order: 'abc' },
    { mode: 'bannerImg', order: [] },
    { mode: 'title', order: [] },
    {},
  ]) {
    assert.equal((await order(bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal(JSON.parse(row.sliderContents)[0].id, 'c');
});

test('changes made at the same moment all stay', async () => {
  const kept = store('uploads/projects/7/sliderContents/kept.png');
  const gone = store('uploads/projects/7/sliderContents/gone.png');
  seed(7, { sliderContents: JSON.stringify([item('kept', kept), item('gone', gone)]) });
  const add = () =>
    send('PATCH', '/api/projects/edit-contents/7', form({ sliderContents: [PNG] }, { mode: 'sliderContents' }));

  const answers = await Promise.all([
    add(),
    add(),
    send('PATCH', '/api/projects/delete-contents/7', { mode: 'sliderContents', contentId: 'gone' }),
    add(),
  ]);
  assert.deepEqual(answers.map(({ status }) => status), [200, 200, 200, 200]);

  const slides = JSON.parse(table.get('7').sliderContents);
  assert.equal(slides.length, 4);
  assert.equal(new Set(slides.map(({ id }) => id)).size, 4);
  assert.deepEqual(stored(), slides.map(({ url }) => url).sort());
});

test('a new project is hidden until the owner shows it', async () => {
  const fields = { title: 'New', subtitle: 'b', overview: 'c', role: ['d'], date: '2027', locationYear: '2027' };
  const created = await send('POST', '/api/projects/create', fields);
  assert.equal(created.body.initialInfos.hidden, true);

  const [id] = table.keys();
  assert.equal((await send('PATCH', `/api/projects/edit-infos/${id}`, { hidden: false })).status, 200);
  assert.equal(table.get(id).hidden, false);
  assert.equal((await send('PATCH', `/api/projects/edit-infos/${id}`, { hidden: 'no' })).status, 400);
});

test('a new project needs a title and a subtitle, the rest can wait', async () => {
  const few = await send('POST', '/api/projects/create', { title: 'Only', subtitle: 'the two' });
  assert.equal(few.status, 200, few.body.msg);
  assert.equal([...table.values()].at(-1).overview, '');

  for (const [body, word] of [[{ subtitle: 'x' }, 'title'], [{ title: 'x', subtitle: ' ' }, 'subtitle'], [undefined, 'title'], [{ title: ['x'], subtitle: 'x' }, 'title']]) {
    const answer = await send('POST', '/api/projects/create', body);
    assert.equal(answer.status, 400, JSON.stringify(body));
    assert.match(answer.body.msg, new RegExp(`"${word}"`));
  }
});

test('a request without a body, or with an order no column can hold, is a 400', async () => {
  seed(7);
  for (const [method, path, body] of [
    ['PATCH', '/reorder', undefined],
    ['PATCH', '/reorder', { projectOrders: [{ id: 7, displayOrder: 2 ** 31 }] }],
    ['PATCH', '/delete-contents/7', undefined],
    ['PATCH', '/edit-contents/7', undefined],
    ['PATCH', '/edit-infos/7', undefined],
    ['PATCH', '/order-contents/7', undefined],
    ['DELETE', '/delete/7', undefined],
  ]) {
    assert.equal((await send(method, `/api/projects${path}`, body)).status, 400, `${method} ${path}`);
  }
});

test('a title made of characters nobody can see is no title', async () => {
  seed(7);
  for (const title of ['\u3164', '\u2800', '\u200d']) {
    assert.equal((await send('PATCH', '/api/projects/edit-infos/7', { title })).status, 400);
  }
});
