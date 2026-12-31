#!/usr/bin/env node
'use strict';

/**
 * Creates blog posts from a folder with a posts.json: a list of posts with the
 * fields of the Posts table and `coverFile`, a path inside that folder.
 *
 *   node scripts/import-posts.js <folder>                             shows what would happen
 *   node scripts/import-posts.js <folder> --apply --database <name>   writes it
 *
 * A post whose slug is already known is skipped, whatever its state. Nothing is
 * ever overwritten or deleted. One mistake in the file stops everything before
 * the first post is written.
 */

require('dotenv').config({ quiet: true });

const { copyFileSync, mkdirSync, readFileSync, realpathSync, rmSync } = require('fs');
const { randomBytes } = require('crypto');
const { join, resolve, sep } = require('path');
const { parseArgs } = require('util');
const db = require('../models');
const { UPLOADS_ROOT } = require('../utils/uploadPaths');
const { POST_COVER_FIELD, detectFileType, isTypeAllowedForField } = require('../utils/mediaTypes');
const { parseImageSize } = require('../utils/imageSize');
const { excerpt, openingText } = require('../utils/postBody');
const { readPostFields } = require('../utils/postFields');
const { slugify, isSlug, isFree } = require('../utils/postSlug');

const WRITTEN = ['title', 'summary', 'body', 'coverAlt', 'tags', 'status', 'publishedAt'];
// Made by the import itself, so a full export of the table is accepted too.
const IGNORED = ['id', 'previousSlugs', 'cover', 'coverSize', 'readingMinutes', 'createdAt', 'updatedAt'];

const readCover = (folder, file) => {
  const root = realpathSync(folder);
  let path;
  try {
    path = realpathSync(resolve(root, file));
  } catch {
    throw new Error(`cover ${file} is not there`);
  }
  if (!path.startsWith(root + sep)) throw new Error(`cover ${file} is outside of the folder`);

  const type = detectFileType(path);
  const size = parseImageSize(readFileSync(path));
  if (!isTypeAllowedForField(POST_COVER_FIELD, type) || !size) {
    throw new Error(`cover ${file} is not a PNG, JPEG or WebP picture`);
  }
  return { path, size, extension: type.extension };
};

const readPost = async (folder, entry) => {
  const unknown = Object.keys(entry).filter(
    (key) => ![...WRITTEN, ...IGNORED, 'slug', 'coverFile'].includes(key)
  );
  if (unknown.length) throw new Error(`unknown fields: ${unknown.join(', ')}`);

  const given = Object.fromEntries(WRITTEN.filter((key) => key in entry).map((key) => [key, entry[key]]));
  const fields = await readPostFields(given);
  const slug = entry.slug ?? slugify(fields.title);
  if (!isSlug(slug)) throw new Error('the slug may have a to z, numbers and single hyphens');
  if (!fields.title) throw new Error('the title is missing');
  if (fields.status === 'trash') throw new Error('status must be draft or published');
  if (fields.status === 'published') {
    if (!fields.body) throw new Error('a published post needs a text');
    fields.publishedAt ??= new Date();
    fields.summary ||= excerpt(openingText(fields.body));
  }

  const count = (html) => String(html ?? '').match(/<img\b/gi)?.length ?? 0;
  return {
    slug,
    fields,
    lostPictures: count(entry.body) - count(fields.body),
    cover: entry.coverFile ? readCover(folder, entry.coverFile) : null,
  };
};

const create = async ({ slug, fields, cover }) => {
  let copied;
  try {
    return await db.sequelize.transaction(async (transaction) => {
      const now = new Date();
      const post = await db.Post.create(
        { ...fields, slug, tags: JSON.stringify(fields.tags ?? []), createdAt: now, updatedAt: now },
        { transaction }
      );
      if (!cover) return post.id;

      const folder = join(UPLOADS_ROOT, 'posts', String(post.id));
      const name = `${POST_COVER_FIELD}_${randomBytes(16).toString('hex')}.${cover.extension}`;
      mkdirSync(folder, { recursive: true });
      copied = join(folder, name);
      copyFileSync(cover.path, copied);
      await db.Post.update(
        { cover: `uploads/posts/${post.id}/${name}`, coverSize: JSON.stringify(cover.size) },
        { where: { id: post.id }, transaction }
      );
      return post.id;
    });
  } catch (error) {
    if (copied) rmSync(copied, { force: true });
    throw error;
  }
};

const importPosts = async ({ folder, apply = false, database, print }) => {
  const content = JSON.parse(readFileSync(join(folder, 'posts.json'), 'utf8'));
  const entries = Array.isArray(content) ? content : content.posts;
  if (!Array.isArray(entries)) throw new Error('posts.json must be a list of posts');

  const name = db.sequelize.getDatabaseName();
  print(`Database "${name}"`);
  if (apply && database !== name) {
    throw new Error(`to write, name the database: --database ${name}`);
  }

  const problems = [];
  const posts = [];
  for (const [index, entry] of entries.entries()) {
    try {
      const post = await readPost(folder, entry ?? {});
      if (posts.some((other) => other.slug === post.slug)) throw new Error('the slug is there twice');
      posts.push(post);
    } catch (error) {
      problems.push(`post ${index + 1} (${entry?.slug ?? entry?.title ?? 'no title'}): ${error.message}`);
    }
  }
  if (problems.length) throw new Error(`nothing was written.\n  ${problems.join('\n  ')}`);

  let created = 0;
  for (const post of posts) {
    const { slug, fields, cover, lostPictures } = post;
    if (!(await isFree(slug))) {
      print(`skip    ${slug}, already there`);
      continue;
    }
    created += 1;
    const state = fields.status === 'published' ? `published ${fields.publishedAt.toISOString()}` : 'draft';
    const id = apply ? ` as #${await create(post)}` : '';
    print(`create  ${slug}${id}, ${state}${cover ? ', with cover' : ''}`);
    if (lostPictures > 0) print(`        ${lostPictures} pictures in the text are left out, add them in the admin`);
  }

  const skipped = posts.length - created;
  print(
    apply
      ? `Created ${created}, skipped ${skipped}.`
      : `Dry run: ${created} to create, ${skipped} to skip. To write: --apply --database ${name}`
  );
};

const main = async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { apply: { type: 'boolean' }, database: { type: 'string' } },
  });
  if (positionals.length !== 1) throw new Error('name the folder that holds posts.json');
  await importPosts({
    ...values,
    folder: positionals[0],
    print: (text) => process.stdout.write(`${text}\n`),
  });
};

if (require.main === module) {
  main()
    .catch((error) => {
      process.stderr.write(`FAIL: ${error.message}\n`);
      process.exitCode = 1;
    })
    .finally(() => db.sequelize.close());
}

module.exports = importPosts;
