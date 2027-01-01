import { useCallback, useEffect, useMemo, useRef } from 'react';
import PropTypes from 'prop-types';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Lead from '../components/blog/Lead';
import { tagName, tagsOf, withTag } from '../components/blog/list';
import Rows from '../components/blog/Rows';
import { BLOG_STEP, blogOf, breadcrumbOf } from '../components/blog/structured';
import { useHeadTags } from '../components/blog/useHeadTags';
import { usePosts } from '../components/blog/usePosts';
import Trouble from '../components/project/Trouble';
import Loud from '../components/Text/Loud';
import Loader from '../components/utils/Loader';
import MetaCard from '../components/utils/MetaCard';
import { publicRoutes } from '../Constants/routes';
import { usePageScroll } from '../hooks/usePageScroll';
import '../components/blog/blog.css';

const AT_ONCE = 12;
const { description } = publicRoutes.find(({ id }) => id === 'blog');

const filterLook =
  '-mx-1 -my-1.5 max-w-full cursor-pointer px-1 py-2.5 text-left wrap-anywhere underline-offset-[0.4em] transition-colors hover:text-white aria-pressed:text-white aria-pressed:underline';

const Filters = ({ tags, all, tag, onChange }) => (
  <div role='group' aria-label='Show' className='type-lead mt-12 flex flex-wrap gap-x-7 gap-y-2 text-secondary-light pointer-all md:mt-16'>
    {[['', all], ...tags].map(([name, count]) => (
      <button key={name} type='button' aria-pressed={tag === name} className={filterLook} onClick={() => onChange(name)}>
        {name ? tagName(name) : 'All'}{' '}
        <span className='type-code'>{count}</span>
      </button>
    ))}
  </div>
);
Filters.propTypes = {
  tags: PropTypes.array.isRequired,
  all: PropTypes.number.isRequired,
  tag: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

const Blog = () => {
  const { posts, state, retry } = usePosts();
  const { search, state: given } = useLocation();
  const navigate = useNavigate();
  const list = useRef(null);
  const firstNew = useRef(0);
  usePageScroll(state !== 'loading');

  const tags = useMemo(() => tagsOf(posts), [posts]);
  const asked = (new URLSearchParams(search).get('tag') || '').toLowerCase();
  const tag = tags.find(([name]) => name.toLowerCase() === asked)?.[0] || '';
  const [lead, ...others] = useMemo(() => withTag(posts, tag), [posts, tag]);
  // In the history, so the back button returns to a list of the same length.
  const shown = given?.shown || AT_ONCE;

  const graph = useMemo(() => [blogOf(posts, { description }), breadcrumbOf([BLOG_STEP])], [posts]);
  useHeadTags({ graph, ready: state === 'ready' });

  const choose = useCallback(
    (name) =>
      navigate({ search: name ? `?tag=${encodeURIComponent(name)}` : '' }, { replace: true, preventScrollReset: true }),
    [navigate]
  );
  const showMore = () => {
    firstNew.current = shown;
    navigate({ search }, { replace: true, preventScrollReset: true, state: { ...given, shown: shown + AT_ONCE } });
  };
  // The button went down or away, so the keys go on at the first new post.
  useEffect(() => {
    if (!firstNew.current) return;
    list.current?.querySelectorAll('.post-row a')[firstNew.current]?.focus({ preventScroll: true });
    firstNew.current = 0;
  }, [shown]);

  return (
    <main className='min-h-[min(100svh,60rem)] page'>
      <MetaCard title='Blog' />
      <div className='story-frame'>
        <header className='page-grid items-end gap-y-8'>
          <h1 className='fit-room pointer-all md:col-span-12'>
            <span className='type-title block'>What I</span> <Loud most='12rem'>found out</Loud>
          </h1>
          <p className='type-lead page-text max-w-lg text-onPrimary-main pointer-all'>
            Most of these happened while I was building my own apps. I write them down so the next person gets there
            faster.
          </p>
        </header>

        {tags.length > 0 && <Filters tags={tags} all={posts.length} tag={tag} onChange={choose} />}

        {lead && (
          <div key={tag} ref={list}>
            <div className='mt-16 md:mt-24'>
              <Lead post={lead} eager />
            </div>
            {others.length > 0 && <Rows posts={others} shown={shown} />}
            {others.length > shown && (
              <div className='page-grid mt-12'>
                <div className='page-text'>
                  <button type='button' className='type-body story-button pointer-all' onClick={showMore}>
                    Show older posts
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {state === 'loading' && <Loader classes='min-h-[60svh]' />}
        {state === 'down' && !lead && (
          <div className='mt-20'>
            <Trouble onRetry={retry}>I can&rsquo;t reach my posts right now. Please try again in a minute.</Trouble>
          </div>
        )}
        {state === 'ready' && !lead && (
          <div className='page-grid mt-16 pointer-all md:mt-24'>
            <div className='page-text border-t border-white/20 pt-6'>
              <p className='type-item max-w-xl'>
                I haven&rsquo;t written anything here yet. My projects are a good place to start.
              </p>
              <Link to='/projects' className='type-body mt-6 story-button'>See my projects</Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};

export default Blog;
