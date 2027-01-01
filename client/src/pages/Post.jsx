import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Article, { Zoom } from '../components/blog/Article';
import { articleOf, needsContents } from '../components/blog/body';
import Contents from '../components/blog/Contents';
import Headline from '../components/blog/Headline';
import Lead from '../components/blog/Lead';
import { isWide, nextOf, tagName, tagsOf } from '../components/blog/list';
import Meta from '../components/blog/Meta';
import Progress from '../components/blog/Progress';
import Rows from '../components/blog/Rows';
import Share from '../components/blog/Share';
import { articleTags, BLOG_STEP, breadcrumbOf, postingOf } from '../components/blog/structured';
import { useHeadTags } from '../components/blog/useHeadTags';
import { usePost } from '../components/blog/usePost';
import { usePosts } from '../components/blog/usePosts';
import Trouble from '../components/project/Trouble';
import Viewer from '../components/project/Viewer';
import Loud from '../components/Text/Loud';
import Loader from '../components/utils/Loader';
import MetaCard from '../components/utils/MetaCard';
import { reqFileWrapper } from '../axios/requests';
import { postPath } from '../Constants/routes';
import { usePageScroll } from '../hooks/usePageScroll';
import { postDescription } from '../utils/describe';
import '../components/blog/blog.css';

const Tags = ({ own, known }) => {
  // A tag that only this post has leads nowhere, so it is a word and not a link.
  const links = new Set(known.map(([name]) => name.toLowerCase()));
  return (
    <ul aria-label='What it is about' className='post-tags'>
      {own.map((tag) => (
        <li key={tag}>
          {links.has(tag.toLowerCase()) ? (
            <Link to={`/blog?tag=${encodeURIComponent(tag)}`} className='story-link'>{tagName(tag)}</Link>
          ) : (
            tagName(tag)
          )}
        </li>
      ))}
    </ul>
  );
};
Tags.propTypes = { own: PropTypes.array.isRequired, known: PropTypes.array.isRequired };

export const Post = ({ post, posts }) => {
  const text = useRef(null);
  const [open, setOpen] = useState(null);
  const { blocks, headings, pictures } = useMemo(() => articleOf(post.body), [post.body]);
  const tags = useMemo(() => tagsOf(posts), [posts]);
  const cover = useMemo(
    () => (post.cover ? { url: post.cover, alt: post.coverAlt || '', ...post.coverSize } : null),
    [post]
  );
  const slides = useMemo(() => (cover ? [cover, ...pictures] : pictures), [cover, pictures]);
  const full = post.body !== undefined;
  const wide = isWide(post);
  const long = needsContents(post, headings);
  const show = useCallback((picture, opener) => setOpen({ at: slides.indexOf(picture), opener, slides }), [slides]);
  const close = useCallback(() => setOpen(null), []);

  // A text that arrived late still opens at the part the address names.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (full && id && window.scrollY < 10) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
  }, [full]);

  return (
    <article>
      <header className='story-frame'>
        <div className='fit-room pointer-all'>
          <Headline as='h1' most='10.5rem'>{post.title}</Headline>
        </div>
        {cover && wide && (
          <Zoom picture={cover} sizes='92vw' onOpen={show} eager className='mt-10 pointer-all md:mt-14' />
        )}
      </header>

      <div className='page-grid post-columns story-frame'>
        <div className='page-label post-aside pointer-all'>
          <div className={long ? '' : 'post-stays'}>
            <Meta post={post} />
            {post.tags.length > 0 && <Tags own={post.tags} known={tags} />}
            {cover && !wide && (
              <Zoom picture={cover} sizes='(min-width: 768px) 30vw, 92vw' onOpen={show} eager className='post-cover' />
            )}
          </div>
          {long && <Contents headings={headings} className='post-stays max-md:hidden' />}
        </div>

        <div className='page-text pointer-all'>
          {full ? (
            <>
              {long && <Contents headings={headings} className='mb-12 md:hidden' />}
              <div ref={text}>
                <Article blocks={blocks} onOpen={show} />
              </div>
              <Share post={post} />
            </>
          ) : (
            <Loader classes='min-h-[60svh]' />
          )}
        </div>
      </div>

      {full && <Progress text={text} />}
      {open && <Viewer title={post.title} {...open} onClosed={close} />}
    </article>
  );
};
Post.propTypes = { post: PropTypes.object.isRequired, posts: PropTypes.array.isRequired };

const Missing = () => (
  <div className='story-frame pointer-all'>
    <MetaCard title="This post isn’t here" />
    <meta name='robots' content='noindex' />
    <h1 className='fit-room'>
      <span className='type-title block'>This post</span> <Loud>isn&rsquo;t here</Loud>
    </h1>
    <div className='page-grid mt-8 md:mt-14'>
      <div className='page-text'>
        <p className='type-lead max-w-lg text-onPrimary-main'>
          I may have renamed it or taken it down. Everything else I wrote is still in one place.
        </p>
        <Link to='/blog' className='type-body mt-8 story-button'>See all posts</Link>
      </div>
    </div>
  </div>
);

const NEXT = 3;

const PostPage = () => {
  const { slug } = useParams();
  const { posts } = usePosts();
  const { state, to, post: own, retry } = usePost(slug);
  const navigate = useNavigate();
  // The list already knows the title and the cover, so the page opens with them.
  const post = own || (state === 'loading' ? posts.find((item) => item.slug === slug) : undefined);
  usePageScroll(state !== 'loading');

  useEffect(() => {
    if (state === 'moved') navigate(postPath({ slug: to }), { replace: true });
  }, [state, to, navigate]);

  const image = post?.cover ? reqFileWrapper(post.cover) : undefined;
  const graph = useMemo(
    () => own && [postingOf(own, { image }), breadcrumbOf([BLOG_STEP, { name: own.title, path: postPath(own) }])],
    [own, image]
  );
  const tags = useMemo(() => own && articleTags(own), [own]);
  useHeadTags({ graph, tags, article: true, ready: state === 'ready' });

  const [next, ...later] = useMemo(() => nextOf(posts, slug, NEXT), [posts, slug]);

  return (
    <main className='min-h-[min(100svh,60rem)] page'>
      {post && <MetaCard title={post.seoTitle || post.title} path={postPath(post)} description={postDescription(post)} image={image} />}
      {state === 'missing' && <Missing />}
      {state === 'down' && (
        <div className='story-frame'>
          <Trouble as='h1' onRetry={retry}>
            I can&rsquo;t load this post right now. Please try again in a minute.
          </Trouble>
        </div>
      )}
      {(state === 'loading' || state === 'moved') && !post && <Loader classes='min-h-[70svh]' />}
      {post && <Post post={post} posts={posts} />}
      {post && (
        <aside aria-label='More posts' className='story-frame mt-24 md:mt-36'>
          {next && (
            <div className='border-t border-white/20 pt-10 md:pt-14'>
              <Lead post={next} label='Read this next' />
            </div>
          )}
          {later.length > 0 && <Rows posts={later} years={false} />}
          <div className='page-grid mt-10'>
            <p className='page-text'>
              <Link to='/blog' className='type-lead inline-block story-link pointer-all'>See all posts</Link>
            </p>
          </div>
        </aside>
      )}
    </main>
  );
};

export default PostPage;
