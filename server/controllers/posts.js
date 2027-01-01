'use strict';

const { randomBytes } = require('crypto');
const { existsSync, readdirSync, rmSync } = require('fs');
const { join } = require('path');
const { Op } = require('sequelize');
const { Post } = require('../models');
const { BadRequestError, ConflictError, NotFoundError } = require('../errors');
const { UPLOADS_ROOT } = require('../utils/uploadPaths');
const { storedImageSize } = require('../utils/imageSize');
const { excerpt, openingText } = require('../utils/postBody');
const { readPostFields, LENGTHS } = require('../utils/postFields');
const parseId = require('../utils/projectId');
const { slugify, isSlug, isFree, freeSlug } = require('../utils/postSlug');
const { isBlank, cut } = require('../utils/plainText');
const transact = require('../utils/transact');
const { postFeed, postSitemap } = require('../utils/postFeed');
const { copyFilesTo } = require('../utils/postCopy');
const { keepVersion, listVersions, readVersion, forgetVersions } = require('../utils/postVersions');

const FEED_LENGTH = 20;

// Named one by one: whatever is added to the table stays private until it is
// added here as well.
const CARD_FIELDS = [
  'id', 'slug', 'title', 'summary', 'cover', 'coverSize', 'coverAlt', 'tags',
  'publishedAt', 'updatedAt', 'readingMinutes',
];
// The old addresses were public. The build of the site sends them on to the new one.
const PAGE_FIELDS = [...CARD_FIELDS, 'body', 'seoTitle', 'seoDescription', 'previousSlugs'];
const LIST_FIELDS = [...CARD_FIELDS, 'status', 'createdAt'];
const EDITOR_FIELDS = [...LIST_FIELDS, 'previousSlugs', 'body', 'seoTitle', 'seoDescription'];

const only = (post, fields) => Object.fromEntries(fields.map((field) => [field, post[field]]));

/** The one rule for what a visitor may see. Every public query is built on it. */
const isPublic = () => ({ status: 'published', publishedAt: { [Op.lte]: new Date() } });

const NEWEST_FIRST = [
  ['publishedAt', 'DESC'],
  ['id', 'DESC'],
];

const publicCards = (options) =>
  Post.findAll({ attributes: CARD_FIELDS, where: isPublic(), order: NEWEST_FIRST, ...options });

/** Every post a visitor may see, in full, with the addresses it had. For utils/pages. */
const publicPosts = () => Post.findAll({ attributes: PAGE_FIELDS, where: isPublic(), order: NEWEST_FIRST });

const getPosts = async (req, res) => {
  const posts = await publicCards();
  res.json({
    succeed: true,
    msg: 'Successfully fetched the posts!',
    result: posts.map((post) => only(post, CARD_FIELDS)),
  });
};

const getPostBySlug = async (req, res) => {
  const slug = req.params.slug.toLowerCase();
  const read = (address) =>
    Post.findOne({ attributes: PAGE_FIELDS, where: { ...isPublic(), ...address }, order: NEWEST_FIRST });

  const post =
    isSlug(slug) &&
    ((await read({ slug })) || (await read({ previousSlugs: { [Op.like]: `%"${slug}"%` } })));
  if (!post) throw new NotFoundError('There is no post at this address.');

  res.json({
    succeed: true,
    msg: 'Successfully fetched the post!',
    result: only(post, PAGE_FIELDS),
  });
};

const getFeed = async (req, res) => {
  const posts = await publicCards({ attributes: [...CARD_FIELDS, 'body'], limit: FEED_LENGTH });
  res.type('application/rss+xml; charset=utf-8').send(postFeed(posts));
};

const getSitemap = async (req, res) => {
  res.type('application/xml; charset=utf-8').send(postSitemap(await publicCards()));
};

const getAllForAdmin = async (req, res) => {
  const posts = await Post.findAll({
    attributes: LIST_FIELDS,
    order: [
      ['updatedAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });
  res.json({
    succeed: true,
    msg: 'Successfully fetched the posts!',
    result: posts.map((post) => only(post, LIST_FIELDS)),
  });
};

const findPost = async (id) => {
  const post = await Post.findByPk(id);
  if (!post) throw new NotFoundError('This post does not exist any more.');
  return post;
};

const getForAdmin = async (req, res) => {
  res.json({
    succeed: true,
    msg: 'Successfully fetched the post!',
    result: only(await findPost(req.params.id), EDITOR_FIELDS),
  });
};

/** The address made from a title. One without Latin letters gets a number. */
const slugFrom = (title, id) => freeSlug(slugify(title) || `post-${id}`, id);

const MOST_TRIES = 5;

/** A new draft. When two start with one title at the same moment, the second looks for its address again. */
const createDraft = async (values) => {
  const now = new Date();
  const base = slugify(values.title);
  for (let tries = 1; ; tries += 1) {
    const slug = base && tries < MOST_TRIES ? await freeSlug(base) : `draft-${randomBytes(6).toString('hex')}`;
    try {
      return await Post.create({ ...values, slug, createdAt: now, updatedAt: now });
    } catch (error) {
      if (error.name !== 'SequelizeUniqueConstraintError' || tries === MOST_TRIES) throw error;
    }
  }
};

const createPost = async (req, res) => {
  const { title = '' } = await readPostFields({ title: req.body?.title });
  const post = await createDraft({ title });

  res.status(201).json({
    succeed: true,
    msg: 'Draft created',
    result: only(await findPost(post.id), EDITOR_FIELDS),
  });
};

const COPY = ' (copy)';

/** A draft with the same content. Its files are copies, so either post can go. */
const copyPost = async (req, res) => {
  const post = await findPost(req.params.id);
  const title = post.title && cut(post.title, LENGTHS.title - COPY.length) + COPY;

  const { id } = await createDraft({
    ...only(post, ['summary', 'coverAlt', 'seoTitle', 'seoDescription', 'readingMinutes']),
    title,
    tags: JSON.stringify(post.tags),
    coverSize: post.coverSize && JSON.stringify(post.coverSize),
  });
  try {
    const [body, cover] = await copyFilesTo(id, [post.body, post.cover]);
    await Post.update({ body, cover }, { where: { id }, silent: true });
  } catch (error) {
    await Post.destroy({ where: { id } });
    await removeFiles(id);
    throw error;
  }

  res.status(201).json({
    succeed: true,
    msg: 'Copied to a new draft',
    result: only(await findPost(id), LIST_FIELDS),
  });
};

const sameTag = (a, b) => a.toLowerCase() === b.toLowerCase();

/**
 * Gives a tag another name in every post. A name that is there already merges
 * the two, an empty one takes the tag away. The posts keep their version, so an
 * open editor does not mind.
 */
const renameTag = async (req, res) => {
  const { from, to } = req.body ?? {};
  if (typeof from !== 'string' || !from.trim()) throw new BadRequestError('Which tag? "from" is missing.');
  const { tags: [name] } = await readPostFields({ tags: [to ?? ''] });

  // Locked, so that tags somebody saves at this moment are not written over.
  const changed = await transact(Post.sequelize, async (transaction) => {
    const posts = await Post.findAll({ attributes: ['id', 'tags'], order: [['id', 'ASC']], transaction, lock: true });
    const holding = posts.filter(({ tags }) => tags.some((tag) => sameTag(tag, from.trim())));
    for (const { id, tags } of holding) {
      const next = [];
      for (const tag of tags) {
        const now = sameTag(tag, from.trim()) ? name : tag;
        if (now && !next.some((one) => sameTag(one, now))) next.push(now);
      }
      await Post.update({ tags: JSON.stringify(next) }, { where: { id }, silent: true, transaction });
    }
    return holding.length;
  });

  res.json({ succeed: true, msg: 'Saved', result: { posts: changed } });
};

const getVersions = async (req, res) => {
  const { id } = await findPost(req.params.id);
  res.json({ succeed: true, msg: 'Successfully fetched the versions!', result: await listVersions(id) });
};

const getVersion = async (req, res) => {
  const id = parseId(req.params.version);
  const version = id && (await readVersion(parseId(req.params.id), id));
  if (!version) throw new NotFoundError('This version does not exist any more.');
  res.json({ succeed: true, msg: 'Successfully fetched the version!', result: version });
};

/** Whether anybody can have seen the post, so that its address must live on. */
const wasPublic = (post) => post.publishedAt !== null && post.publishedAt <= new Date();

const nextSlug = async (post, fields) => {
  if (fields.slug) {
    if (fields.slug === post.slug) return post.slug;
    if (await isFree(fields.slug, post.id)) return fields.slug;
    throw new BadRequestError(`The address "${fields.slug}" is already taken. Choose another one.`);
  }

  // Follows the title until the post is out, unless it was written by hand.
  const was = slugify(post.title) || `post-${post.id}`;
  const automatic = post.slug.startsWith(was) && /^(-\d+)?$/.test(post.slug.slice(was.length));
  const follows = fields.slug === '' || (!wasPublic(post) && (automatic || post.title === ''));
  const title = fields.title ?? post.title;
  if (!follows || (fields.slug !== '' && title === post.title)) return post.slug;
  return title ? slugFrom(title, post.id) : post.slug;
};

const COVER_NAME = /^postCover_[0-9a-f]{32}\.(?:png|jpeg|webp)$/;

/** The stored path of a cover uploaded for this very post, with its size. */
const readCover = async (value, id) => {
  if (value === null || value === '') return { cover: null, coverSize: null };

  const folder = `uploads/posts/${id}/`;
  const own =
    typeof value === 'string' && value.startsWith(folder) && COVER_NAME.test(value.slice(folder.length));
  const size = own ? await storedImageSize(value) : null;
  if (!size) throw new BadRequestError('This cover was not uploaded for this post.');
  return { cover: value, coverSize: size };
};

const assertComplete = (post) => {
  if (isBlank(post.title)) throw new BadRequestError('Give the post a title before publishing it.');
  if (!post.body) throw new BadRequestError('Write something before publishing the post.');
};

const CHANGED_ELSEWHERE = 'This post was changed somewhere else since you opened it.';

// Always later than the version before, also within the same millisecond.
const versionAfter = (post) => new Date(Math.max(Date.now(), post.updatedAt.getTime() + 1));

const updatePost = async (req, res) => {
  const post = await findPost(req.params.id);
  const { updatedAt: seen, cover, ...rest } = req.body ?? {};
  const fields = await readPostFields(rest);
  if (cover !== undefined) Object.assign(fields, await readCover(cover, post.id));

  // The editor sends the version it started from.
  if (seen !== undefined && new Date(seen).getTime() !== post.updatedAt.getTime()) {
    throw new ConflictError(CHANGED_ELSEWHERE);
  }
  if (Object.keys(fields).length === 0) throw new BadRequestError('Nothing to update.');
  if (post.status === 'trash' && fields.status !== 'draft') {
    throw new BadRequestError('This post is in the trash. Restore it first.');
  }

  const next = { ...only(post, EDITOR_FIELDS), ...fields };
  next.slug = await nextSlug(post, fields);
  if (next.slug !== post.slug) {
    const kept = wasPublic(post) ? [...post.previousSlugs, post.slug] : post.previousSlugs;
    next.previousSlugs = [...new Set(kept)].filter((slug) => slug !== next.slug);
  }

  if (next.status === 'published') {
    assertComplete(next);
    if (!next.publishedAt) next.publishedAt = new Date();
    if (!next.summary) next.summary = excerpt(openingText(next.body));
  }

  // `updatedAt` in the condition: of two saves at the same moment, one wins and
  // the other is told.
  const [written] = await Post.update(
    {
      ...only(next, [
        'slug', 'title', 'summary', 'body', 'cover', 'coverAlt', 'status', 'publishedAt', 'readingMinutes',
        'seoTitle', 'seoDescription',
      ]),
      // Only when they came along: another tab may have renamed a tag since the post was read.
      ...(fields.tags ? { tags: JSON.stringify(next.tags) } : {}),
      previousSlugs: JSON.stringify(next.previousSlugs),
      coverSize: next.coverSize && JSON.stringify(next.coverSize),
      updatedAt: versionAfter(post),
    },
    { where: { id: post.id, updatedAt: post.updatedAt }, silent: true }
  );
  if (written === 0) throw new ConflictError(CHANGED_ELSEWHERE);
  await keepVersion(post, next);

  res.json({
    succeed: true,
    msg: 'Saved',
    result: only(await findPost(post.id), EDITOR_FIELDS),
  });
};

/** Removes the files of a deleted post, except those another post shows. Never throws. */
const removeFiles = async (id) => {
  const folder = join(UPLOADS_ROOT, 'posts', String(id));
  const stored = `uploads/posts/${id}/`;
  try {
    if (!existsSync(folder)) return;
    const others = await Post.findAll({
      attributes: ['body'],
      where: { body: { [Op.like]: `%${stored}%` } },
    });
    const shown = others.map((post) => post.body).join('');
    const names = readdirSync(folder);
    const unused = names.filter((name) => !shown.includes(stored + name));

    if (unused.length === names.length) rmSync(folder, { recursive: true, force: true });
    else unused.forEach((name) => rmSync(join(folder, name), { force: true }));
  } catch (error) {
    console.error(`[${new Date().toISOString()}] files of post ${id} not removed ->`, error.message);
  }
};

const deletePost = async (req, res) => {
  const post = await findPost(req.params.id);

  if (req.query.forever !== '1') {
    if (post.status !== 'trash') {
      await Post.update(
        { status: 'trash', updatedAt: versionAfter(post) },
        { where: { id: post.id }, silent: true }
      );
    }
    res.json({ succeed: true, msg: 'Moved to the trash' });
    return;
  }

  // In the condition as well: a post restored a moment ago stays.
  const removed =
    post.status === 'trash' && (await Post.destroy({ where: { id: post.id, status: 'trash' } }));
  if (!removed) throw new BadRequestError('Only a post in the trash can be deleted for good.');
  await forgetVersions(post.id);
  await removeFiles(post.id);
  res.json({ succeed: true, msg: 'Deleted for good' });
};

// The signature was right, so the rest is checked: a picture without a readable
// size is a broken file.
const measured = async (files) => {
  if (!files?.length) throw new BadRequestError('No picture was uploaded.');
  return Promise.all(
    files.map(async (file) => {
      const size = await storedImageSize(file.path);
      if (!size) throw new BadRequestError(`"${file.originalname}" is not a readable picture.`);
      return { url: file.path, ...size };
    })
  );
};

// Stored only. PATCH with `cover` puts it on the post, so the cover of a
// published post changes together with the rest.
const uploadCover = async (req, res) => {
  const [{ url, width, height }] = await measured(req.files);
  res.json({
    succeed: true,
    msg: 'Cover uploaded',
    result: { cover: url, coverSize: { width, height } },
  });
};

const uploadPictures = async (req, res) => {
  res.json({ succeed: true, msg: 'Pictures uploaded', result: await measured(req.files) });
};

module.exports = {
  getPosts,
  getPostBySlug,
  getFeed,
  getSitemap,
  getAllForAdmin,
  getForAdmin,
  createPost,
  copyPost,
  renameTag,
  getVersions,
  getVersion,
  updatePost,
  deletePost,
  uploadCover,
  uploadPictures,
  findPost,
  publicPosts,
};
