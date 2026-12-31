import { asPost, asPostCard } from './postShape';
import { request } from './http';
import { prefetch, take } from './public';
import { inShape } from './shape';

const POSTS = '/api/posts';

// Not in api/public.js: only the blog needs this, and that file is in the first bundle.
export const fetchPosts = () => request(POSTS).then(inShape((rows) => rows.map(asPostCard)));

const fetchPost = (slug) => request(`${POSTS}/${encodeURIComponent(slug)}`).then(inShape(asPost));

export const prefetchPost = (slug) => prefetch(`post:${slug}`, () => fetchPost(slug));

// Hover is a mouse signal only: a touch that starts a scroll also "enters".
export const prefetchPostOnHover = (slug) => (event) => {
  if (event.pointerType === 'mouse') prefetchPost(slug);
};

export const takePost = (slug) => take(`post:${slug}`, () => fetchPost(slug));
