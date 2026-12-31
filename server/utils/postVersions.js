'use strict';

const { Op } = require('sequelize');
const { PostVersion } = require('../models');

const KEPT = 30;
// A draft saves itself every few seconds. One text in this time is enough.
const DRAFT_PAUSE_MS = 10 * 60 * 1000;

const NEWEST_FIRST = [
  ['savedAt', 'DESC'],
  ['id', 'DESC'],
];

const newest = (postId, options) =>
  PostVersion.findAll({ where: { postId }, order: NEWEST_FIRST, ...options });

/**
 * Keeps the text `post` had before a change. Never throws: the change itself is
 * saved by now, and must not look failed.
 */
const keepVersion = async (post, next, now = Date.now()) => {
  if (!post.body || (post.body === next.body && post.title === next.title)) return;
  try {
    if (post.status !== 'published') {
      const [last] = await newest(post.id, { attributes: ['id', 'savedAt'], limit: 1 });
      if (last && now - last.savedAt.getTime() < DRAFT_PAUSE_MS) return;
    }
    await PostVersion.create({ postId: post.id, title: post.title, body: post.body, savedAt: post.updatedAt });

    const [oldest] = await newest(post.id, { attributes: ['id'], offset: KEPT, limit: 1 });
    if (oldest) await PostVersion.destroy({ where: { postId: post.id, id: { [Op.lte]: oldest.id } } });
  } catch (error) {
    console.error(`[${new Date().toISOString()}] version of post ${post.id} not kept ->`, error.message);
  }
};

const listVersions = (postId) => newest(postId, { attributes: ['id', 'title', 'savedAt'] });
const readVersion = (postId, id) => PostVersion.findOne({ where: { id, postId } });

/** For a post that is gone. What stays behind is only untidy, so this never throws. */
const forgetVersions = async (postId) => {
  try {
    await PostVersion.destroy({ where: { postId } });
  } catch (error) {
    console.error(`[${new Date().toISOString()}] versions of post ${postId} not removed ->`, error.message);
  }
};

module.exports = { keepVersion, listVersions, readVersion, forgetVersions, KEPT };
