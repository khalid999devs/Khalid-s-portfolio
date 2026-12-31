import { stateOf } from './when.js';

// Which posts the list shows, and in which order.

export const VIEWS = [
  ['all', 'All'],
  ['draft', 'Drafts'],
  ['scheduled', 'Scheduled'],
  ['published', 'Published'],
  ['trash', 'Trash'],
];

export const isIn = (view, post) => {
  const state = stateOf(post);
  return view === 'all' ? state !== 'trash' : state === view;
};

const time = (value) => (value ? new Date(value).getTime() : 0);

export const ORDERS = [
  ['edited', 'Last edited', (a, b) => time(b.updatedAt) - time(a.updatedAt)],
  ['date', 'Publish date', (a, b) => time(b.publishedAt) - time(a.publishedAt)],
  ['title', 'Title', (a, b) => (a.title || 'Untitled').localeCompare(b.title || 'Untitled', undefined, { numeric: true })],
  ['length', 'Longest first', (a, b) => b.readingMinutes - a.readingMinutes],
];

const has = (post, tag) => post.tags.some((one) => one.toLowerCase() === tag.toLowerCase());

const matches = (post, needle) =>
  [post.title, post.summary, post.slug, ...post.tags].some((text) => text.toLowerCase().includes(needle));

/** Without an order the server's own stays: what needs work first, then the newest. */
export const shownPosts = (posts, { view = 'all', tag = '', order = '', search = '' }) => {
  const needle = search.trim().toLowerCase();
  const found = posts.filter((post) => isIn(view, post) && (!tag || has(post, tag)) && (!needle || matches(post, needle)));
  const compare = ORDERS.find(([key]) => key === order)?.[2];
  return compare ? found.sort(compare) : found;
};

/** Every tag with the number of its posts, `[name, count]`, in the order of the alphabet. */
export const tagCounts = (posts) => {
  const counts = new Map();
  for (const tag of posts.flatMap((post) => post.tags)) {
    const key = tag.toLowerCase();
    counts.set(key, [counts.get(key)?.[0] ?? tag, (counts.get(key)?.[1] ?? 0) + 1]);
  }
  return [...counts.values()].sort(([a], [b]) => a.localeCompare(b));
};
