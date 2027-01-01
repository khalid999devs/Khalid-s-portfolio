// What the pages work out from the list of posts.
// The tests and the build load this file in plain Node.

import { HOME_ZONE } from '../../Constants/zone.js';

const day = (options) => new Intl.DateTimeFormat('en-GB', { timeZone: HOME_ZONE, ...options });
const FULL = day({ day: 'numeric', month: 'long', year: 'numeric' });
const SHORT = day({ day: 'numeric', month: 'long' });
const YEAR = day({ year: 'numeric' });

// Always the day it was for the writer, so the build and every visitor see the same.
const written = (format) => (value) => {
  const date = new Date(value ?? NaN);
  return Number.isNaN(date.getTime()) ? '' : format.format(date);
};
export const fullDate = written(FULL);
export const shortDate = written(SHORT);
export const yearOf = written(YEAR);

export const minutesToRead = (minutes) => `${minutes} minute${minutes === 1 ? '' : 's'}`;

/** [{ year, posts }] in the order of the list. */
export const byYear = (posts) => {
  const years = [];
  posts.forEach((post) => {
    const year = yearOf(post.publishedAt);
    if (years.at(-1)?.year !== year) years.push({ year, posts: [] });
    years.at(-1).posts.push(post);
  });
  return years;
};

/** 'system design' is written 'System design', and 'iOS' stays. */
export const tagName = (tag) => (/\p{Lu}/u.test(tag) ? tag : tag.charAt(0).toUpperCase() + tag.slice(1));

const ENOUGH_POSTS = 8;
const MOST_TAGS = 6;
const same = (tag) => tag.toLowerCase();

/** The tags worth a filter, [name, count], the most used first. None while the list is short. */
export const tagsOf = (posts) => {
  if (posts.length < ENOUGH_POSTS) return [];
  const counts = new Map();
  posts.forEach(({ tags }) =>
    new Set(tags.map(same)).forEach((key) => counts.set(key, (counts.get(key) || 0) + 1))
  );
  const names = new Map(posts.flatMap(({ tags }) => tags.map((tag) => [same(tag), tag])).reverse());
  const useful = [...counts].filter(([, count]) => count > 1 && count < posts.length);
  if (useful.length < 2) return [];
  return useful
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .slice(0, MOST_TAGS)
    .map(([key, count]) => [names.get(key), count]);
};

export const withTag = (posts, tag) =>
  tag ? posts.filter(({ tags }) => tags.some((own) => same(own) === same(tag))) : posts;

/** The posts to read after this one: the older ones, then the list from its start. */
export const nextOf = (posts, slug, count) => {
  const at = posts.findIndex((post) => post.slug === slug);
  return [...posts.slice(at + 1), ...posts.slice(0, Math.max(0, at))].slice(0, count);
};

/** A cover that is higher than wide stands beside the text, a wide one above it. */
export const isWide = ({ coverSize }) => Boolean(coverSize) && coverSize.width / coverSize.height > 1.15;
