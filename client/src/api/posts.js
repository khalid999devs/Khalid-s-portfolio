import { asPost, asPostCard } from './postShape';
import { isUpwork } from '../config';
import { request } from './http';
import { prefetch, take } from './public';
import { inShape } from './shape';

const POSTS = '/api/posts';
const build = { upwork: isUpwork };

// Not in api/public.js: only the blog needs this, and that file is in the first bundle.
export const fetchPosts = () => request(POSTS).then(inShape((rows) => rows.map((row) => asPostCard(row, build))));

const fetchPost = (slug) => request(`${POSTS}/${encodeURIComponent(slug)}`).then(inShape((row) => asPost(row, build)));

export const prefetchPost = (slug) => prefetch(`post:${slug}`, () => fetchPost(slug));

// Hover is a mouse signal only: a touch that starts a scroll also "enters".
export const prefetchPostOnHover = (slug) => (event) => {
  if (event.pointerType === 'mouse') prefetchPost(slug);
};

export const takePost = (slug) => take(`post:${slug}`, () => fetchPost(slug));
