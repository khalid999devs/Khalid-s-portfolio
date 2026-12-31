'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync } = require('fs');
const { tmpdir } = require('os');
const { join } = require('path');

process.env.DB_NAME = 'posts_import_test';
const scratch = mkdtempSync(join(tmpdir(), 'import-posts-'));
process.env.UPLOADS_DIR = join(scratch, 'uploads');

const db = require('../models');
const table = require('./support/postTable')(db);
const importPosts = require('../scripts/import-posts');

// The import on its own. Only the table is a stand-in.
db.sequelize.transaction = async (work) => work();

const PNG = Buffer.alloc(24);
PNG.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
PNG.write('IHDR', 12, 'ascii');
PNG.writeUInt32BE(1600, 16);
PNG.writeUInt32BE(900, 20);

const folder = join(scratch, 'posts');
mkdirSync(join(folder, 'covers'), { recursive: true });
writeFileSync(join(folder, 'covers', 'a.png'), PNG);
writeFileSync(join(folder, 'covers', 'fake.png'), '<svg onload="alert(1)"></svg>');
writeFileSync(join(scratch, 'outside.png'), PNG);
symlinkSync(join(scratch, 'outside.png'), join(folder, 'covers', 'link.png'));

test.beforeEach(() => table.clear());
test.after(() => rmSync(scratch, { recursive: true, force: true }));

const run = async (posts, options = {}) => {
  writeFileSync(join(folder, 'posts.json'), JSON.stringify(posts));
  const lines = [];
  await importPosts({ folder, print: (line) => lines.push(line), ...options });
  return lines.join('\n');
};
const WRITE = { apply: true, database: 'posts_import_test' };
const titles = async () => (await db.Post.findAll()).map((post) => post.title);

const POSTS = [
  {
    slug: 'first',
    title: 'First',
    body: '<p onclick="x()">Hello</p><img src="pictures/a.png">',
    tags: ['React'],
    status: 'published',
    publishedAt: '2026-05-01T08:00:00Z',
    coverFile: 'covers/a.png',
    coverAlt: 'A view',
  },
  { title: 'Second one', body: '<p>Later</p>' },
];

test('without --apply it only tells', async () => {
  const output = await run(POSTS);
  assert.match(output, /create {2}first, published 2026-05-01T08:00:00.000Z, with cover/);
  assert.match(output, /create {2}second-one, draft/);
  assert.match(output, /1 pictures in the text are left out/);
  assert.match(output, /Dry run: 2 to create, 0 to skip/);
  assert.deepEqual(await titles(), []);
  assert.equal(existsSync(process.env.UPLOADS_DIR), false);
});

test('writing needs the name of the database', async () => {
  for (const database of [undefined, 'another']) {
    await assert.rejects(run(POSTS, { apply: true, database }), /name the database/);
  }
  assert.deepEqual(await titles(), []);
});

test('it creates the posts with cover, date and a clean text', async () => {
  await run(POSTS, WRITE);
  const first = await db.Post.findOne({ where: { slug: 'first' } });
  assert.equal(first.body, '<p>Hello</p>');
  assert.equal(first.summary, 'Hello');
  assert.equal(first.status, 'published');
  assert.equal(first.publishedAt.toISOString(), '2026-05-01T08:00:00.000Z');
  assert.equal(first.readingMinutes, 1);
  assert.deepEqual(first.tags, ['React']);
  assert.deepEqual(first.coverSize, { width: 1600, height: 900 });
  assert.match(first.cover, new RegExp(`^uploads/posts/${first.id}/postCover_[0-9a-f]{32}\\.png$`));
  assert.deepEqual(readFileSync(join(scratch, first.cover)), PNG);

  const second = await db.Post.findOne({ where: { slug: 'second-one' } });
  assert.equal(second.status, 'draft');
  assert.equal(second.cover, null);
});

test('a second run changes nothing, whatever became of the posts', async () => {
  await run(POSTS, WRITE);
  await db.Post.update({ title: 'Edited', status: 'trash' }, { where: { slug: 'first' } });
  await db.Post.update({ slug: 'moved', previousSlugs: '["second-one"]' }, { where: { slug: 'second-one' } });

  assert.match(await run(POSTS, WRITE), /Created 0, skipped 2/);
  assert.deepEqual((await titles()).sort(), ['Edited', 'Second one']);
});

test('one mistake stops everything', async () => {
  const good = { title: 'Good', body: '<p>a</p>' };
  const mistakes = [
    [{ body: '<p>a</p>' }, /title is missing|single hyphens/],
    [{ ...good, slug: 'Bad Slug' }, /slug may have/],
    [{ ...good, slug: '../x' }, /slug may have/],
    [{ ...good, titel: 'x' }, /unknown fields: titel/],
    [{ ...good, status: 'trash' }, /draft or published/],
    [{ title: 'Empty', status: 'published' }, /needs a text/],
    [{ ...good, publishedAt: 'soon' }, /valid date/],
    [{ ...good, tags: 'x' }, /list of strings/],
    [{ ...good, coverFile: 'covers/none.png' }, /is not there/],
    [{ ...good, coverFile: 'covers/fake.png' }, /is not a PNG/],
    [{ ...good, coverFile: '../outside.png' }, /outside of the folder/],
    [{ ...good, coverFile: 'covers/link.png' }, /outside of the folder/],
    [POSTS[0], /there twice/],
  ];
  for (const [mistake, expected] of mistakes) {
    await assert.rejects(run([POSTS[0], mistake], WRITE), expected);
    assert.deepEqual(await titles(), []);
  }
  await assert.rejects(run({ post: 1 }, WRITE), /must be a list/);
});
