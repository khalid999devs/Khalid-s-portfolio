import { posts as known } from 'virtual:posts';
import { fetchPosts } from '../../api/posts';
import { createList } from '../../hooks/createList';

const NONE = [];
const useList = createList(fetchPosts, known.length ? known : null);

/** The posts, newest first, and how they are doing: 'ready', 'loading' or 'down'. */
export const usePosts = () => {
  const { list, state, retry } = useList();
  return { posts: list || NONE, state, retry };
};
