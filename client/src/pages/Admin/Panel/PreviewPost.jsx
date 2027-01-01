import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { asPost } from '../../../api/postShape';
import { readPost } from '../../../axios/posts';
import '../../../axios/global.js';
import { createCopies } from '../../../components/Admin/Blog/copies';
import { usePosts } from '../../../components/blog/usePosts';
import Loader from '../../../components/utils/Loader';
import { usePageScroll } from '../../../hooks/usePageScroll';
import { Post } from '../../Post';

const NONE = 'preview';

/** The post as the server has it, or with what only this device knows. */
const load = async (id, unsaved) => {
  const post = await readPost(id);
  const copy = unsaved && createCopies(window.localStorage, id, NONE).newest(post);
  const shown = { ...post, ...copy?.fields };
  return asPost({
    ...shown,
    coverSize: shown.cover === post.cover ? post.coverSize : null,
    publishedAt: shown.publishedAt ?? new Date().toISOString(),
    title: shown.title || 'Untitled',
  });
};

/** A post exactly like a visitor will see it. Only for the owner. */
const PreviewPost = () => {
  const { id } = useParams();
  const { pathname, search } = useLocation();
  const [params] = useSearchParams();
  const unsaved = params.has('unsaved');
  const { posts } = usePosts();
  const [post, setPost] = useState(null);
  const [wrong, setWrong] = useState(null);
  usePageScroll(Boolean(post));

  useEffect(() => {
    load(id, unsaved).then(setPost, (error) => setWrong(error));
  }, [id, unsaved]);

  return (
    <main className='page min-h-svh'>
      <title>Preview</title>
      <meta name='robots' content='noindex' />
      {!post && !wrong && <Loader classes='min-h-[70svh]' />}
      {wrong && (
        <div className='pointer-all story-frame'>
          <p role='alert' className='type-lead'>{wrong.message}</p>
          {[401, 403].includes(wrong.status) && (
            <Link to='/admin-login' state={{ from: pathname + search }} className='type-body story-button mt-8'>Sign in</Link>
          )}
        </div>
      )}
      {post && <Post post={post} posts={posts} />}
      <p className='pointer-events-none fixed inset-x-0 bottom-4 z-40 mx-auto w-fit border border-white/30 bg-[#0b0b0c] px-4 py-2 text-sm'>
        Preview, only you see this
      </p>
    </main>
  );
};

export default PreviewPost;
