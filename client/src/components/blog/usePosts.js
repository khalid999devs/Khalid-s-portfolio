import { useCallback, useEffect, useState } from 'react';
import { posts as known } from 'virtual:posts';
import { fetchPosts } from '../../api/posts';
import { newer } from '../../api/shape';

const NONE = [];

// Kept for the visit, so the way back opens at once.
let latest = known.length ? known : null;

const readable = (answer) => {
  if (!answer?.succeed || !Array.isArray(answer.result)) throw new Error('The posts did not arrive');
  return answer.result;
};
// A server without the blog has no posts. The ones that are known stay.
const orNone = (error) => {
  if (error?.status === 404 && !latest) return { succeed: true, result: [] };
  throw error;
};

/** The posts, newest first, and how they are doing: 'ready', 'loading' or 'down'. */
export const usePosts = () => {
  const [posts, setPosts] = useState(latest);
  const [down, setDown] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let gone = false;
    fetchPosts()
      .catch(orNone)
      .then((answer) => {
        const result = readable(answer);
        latest = latest ? newer(latest, result) : result;
        if (!gone) setPosts(latest);
      })
      .catch(() => !gone && setDown(true));
    return () => {
      gone = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setDown(false);
    setAttempt((count) => count + 1);
  }, []);

  return { posts: posts || NONE, state: posts ? 'ready' : down ? 'down' : 'loading', retry };
};
