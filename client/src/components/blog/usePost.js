import { useCallback, useEffect, useState } from 'react';
import { takePost } from '../../api/posts';
import { newer } from '../../api/shape';
import { postPath } from '../../Constants/routes';

export const DATA_ID = 'post-data';

// Posts that were open in this visit, so the way back is instant.
const kept = new Map();
const keep = (post) => {
  kept.set(post.slug, kept.has(post.slug) ? newer(kept.get(post.slug), post) : post);
  return kept.get(post.slug);
};

// A static page carries its post, see scripts/prerender.mjs.
const inPage = () => {
  if (typeof document === 'undefined') return globalThis.postOfPage;
  try {
    return JSON.parse(document.getElementById(DATA_ID)?.textContent || 'null');
  } catch {
    return null;
  }
};
const known = (slug) => {
  if (!kept.has(slug)) {
    const post = inPage();
    if (post?.slug !== slug) return undefined;
    keep(post);
  }
  return kept.get(slug);
};

// The API is silent. The static page of the post still has it.
const fromPage = async (slug) => {
  const response = await fetch(postPath({ slug }));
  const html = response.ok ? await response.text() : '';
  const [, json] = new RegExp(`<script id="${DATA_ID}"[^>]*>([\\s\\S]*?)</script>`).exec(html) || [];
  const post = json && JSON.parse(json);
  if (post?.slug !== slug) throw new Error('The page has no post');
  return post;
};

const isMissing = ({ status }) => status >= 400 && status < 500 && status !== 429;

/**
 * One post in full and how it is doing: 'ready', 'loading', 'missing', 'down',
 * or 'moved' when it has a new address. A post from the build is ready at once
 * and the API then corrects it.
 */
export const usePost = (slug) => {
  const [answer, setAnswer] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let gone = false;
    const say = (next) => !gone && setAnswer({ slug, ...next });
    takePost(slug)
      .then((res) => {
        if (!res?.succeed || !res.result) return say({ state: 'missing' });
        const post = keep(res.result);
        return say(post.slug === slug ? { post } : { state: 'moved', to: post.slug });
      })
      .catch((error) => {
        if (isMissing(error)) {
          kept.delete(slug);
          return say({ state: 'missing' });
        }
        if (known(slug)) return undefined;
        return fromPage(slug).then(
          (post) => say({ post: keep(post) }),
          () => say({ state: 'down' })
        );
      });
    return () => {
      gone = true;
    };
  }, [slug, attempt]);

  const retry = useCallback(() => {
    setAnswer({});
    setAttempt((count) => count + 1);
  }, []);

  // An answer for the page before this one does not count.
  const own = answer.slug === slug ? answer : {};
  if (own.state === 'missing' || own.state === 'moved') return { state: own.state, to: own.to, retry };
  const post = own.post || known(slug);
  return { state: post ? 'ready' : own.state || 'loading', post, retry };
};
