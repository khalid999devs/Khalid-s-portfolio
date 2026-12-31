'use strict';

const { Op } = require('sequelize');
const { Post } = require('../models');
const slugify = require('./slugify');

// The address of a post: /blog/<slug>.

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Words the API or the site use themselves under the same path.
const RESERVED = ['admin', 'feed', 'sitemap', 'new', 'index'];

const isSlug = (value) => typeof value === 'string' && value.length <= 160 && SLUG.test(value);

/** Posts that answer to this address, now or from before. */
const holdersOf = (where, exceptId) =>
  Post.findAll({
    attributes: ['id', 'title', 'slug', 'previousSlugs'],
    where: { [Op.or]: where, ...(exceptId ? { id: { [Op.ne]: exceptId } } : {}) },
  });

const isFree = async (slug, exceptId) =>
  !RESERVED.includes(slug) &&
  (await holdersOf([{ slug }, { previousSlugs: { [Op.like]: `%"${slug}"%` } }], exceptId)).length === 0;

/** `base`, or `base-2`, `base-3` and so on: the first that no other post has. */
const freeSlug = async (base, exceptId) => {
  const holders = await holdersOf(
    [{ slug: { [Op.like]: `${base}%` } }, { previousSlugs: { [Op.like]: `%"${base}%` } }],
    exceptId
  );
  const taken = new Set([...RESERVED, ...holders.flatMap((post) => [post.slug, ...post.previousSlugs])]);
  if (!taken.has(base)) return base;

  let number = 2;
  while (taken.has(`${base}-${number}`)) number += 1;
  return `${base}-${number}`;
};

module.exports = { slugify, isSlug, isFree, freeSlug };
