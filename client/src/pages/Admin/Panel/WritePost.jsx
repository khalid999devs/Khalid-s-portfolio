import { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { listPosts, readPost } from '../../../axios/posts';
import Loader from '../../../components/utils/Loader';
import Writer from '../../../components/Admin/Blog/Writer';

const tagsOf = (posts) => [...new Set(posts.flatMap((post) => post.tags))].sort((a, b) => a.localeCompare(b));

/** Loads the post, then hands it to the writing screen. */
const WritePost = () => {
  const { id } = useParams();
  const { setPageTitle } = useOutletContext();
  const [answer, setAnswer] = useState({});

  useEffect(() => setPageTitle('Write'), [setPageTitle]);

  useEffect(() => {
    let left = false;
    // The tags of the other posts are only a help, so they may fail.
    Promise.all([readPost(id), listPosts().catch(() => [])]).then(
      ([post, posts]) => !left && setAnswer({ id, post, tags: tagsOf(posts) }),
      (error) => !left && setAnswer({ id, message: error.message })
    );
    return () => {
      left = true;
    };
  }, [id]);

  const { post, tags, message } = answer.id === id ? answer : {};
  return (
    <>
      {post && <Writer key={post.id} post={post} knownTags={tags} />}
      {message && (
        <div className='write-missing'>
          <p role='alert'>{message}</p>
          <Link to='/admin/blog' className='btn'>All posts</Link>
        </div>
      )}
      {!post && !message && <Loader classes='min-h-screen' />}
    </>
  );
};

export default WritePost;
