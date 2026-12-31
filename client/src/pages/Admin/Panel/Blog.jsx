import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { MdOutlineEdit, MdOutlineSell } from 'react-icons/md';
import { copyPost, createPost, deletePostForGood, listPosts, savePost, trashPost } from '../../../axios/posts';
import PostRow from '../../../components/Admin/Blog/PostRow';
import { isIn, ORDERS, shownPosts, tagCounts, VIEWS } from '../../../components/Admin/Blog/postList';
import Question from '../../../components/Admin/Blog/Question';
import TagsDialog from '../../../components/Admin/Blog/TagsDialog';
import LoadFailed from '../../../components/Admin/LoadFailed';
import Loader from '../../../components/utils/Loader';

const EMPTY = {
  all: 'Nothing written yet.',
  draft: 'No drafts.',
  scheduled: 'Nothing is scheduled.',
  published: 'Nothing is published yet.',
  trash: 'The trash is empty.',
};

// Opened before and left without a word. No need for another one.
const isUnused = (post) =>
  post.status === 'draft' && !post.title && !post.summary && !post.cover && post.readingMinutes === 0;

const Blog = () => {
  const { setPageTitle, searchTerm, setSearchTerm } = useOutletContext();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [posts, setPosts] = useState(null);
  const [failed, setFailed] = useState('');
  const [message, setMessage] = useState('');
  const [asked, setAsked] = useState(null);
  const [busy, setBusy] = useState(false);

  const view = VIEWS.some(([key]) => key === params.get('state')) ? params.get('state') : 'all';
  const tag = params.get('tag') ?? '';
  const order = params.get('order') ?? '';
  const search = searchTerm.trim();
  const tags = tagCounts(posts ?? []);
  const choose = (name, value) =>
    setParams(
      (now) => {
        if (value) now.set(name, value);
        else now.delete(name);
        return now;
      },
      { replace: true }
    );

  const load = useCallback(() => listPosts().then(setPosts, (error) => setFailed(error.message)), []);
  useEffect(() => {
    setPageTitle('Blog');
    load();
  }, [setPageTitle, load]);

  const write = async () => {
    setBusy(true);
    setMessage('');
    try {
      const { id } = posts?.find(isUnused) ?? (await createPost());
      navigate(`/admin/blog/${id}`);
    } catch (error) {
      setMessage(error.message);
      setBusy(false);
    }
  };

  const copy = async (post) => {
    setBusy(true);
    setMessage('');
    try {
      const made = await copyPost(post.id);
      setPosts((all) => [made, ...all]);
      setMessage(`“${made.title || 'Untitled'}” is a new draft.`);
    } catch (error) {
      setMessage(error.message);
    }
    setBusy(false);
  };

  const restore = async (post) => {
    setBusy(true);
    setMessage('');
    try {
      const saved = await savePost(post.id, { status: 'draft' });
      setPosts((all) => all.map((one) => (one.id === saved.id ? { ...one, ...saved } : one)));
      setMessage(`“${post.title || 'Untitled'}” is a draft again.`);
    } catch (error) {
      setMessage(error.message);
    }
    setBusy(false);
  };

  const trash = async () => {
    await trashPost(asked.post.id);
    const at = new Date().toISOString();
    setPosts((all) => all.map((one) => (one.id === asked.post.id ? { ...one, status: 'trash', updatedAt: at } : one)));
    setAsked(null);
  };

  const remove = async () => {
    await deletePostForGood(asked.post.id);
    setPosts((all) => all.filter((one) => one.id !== asked.post.id));
    setAsked(null);
  };

  const shown = shownPosts(posts ?? [], { view, tag, order, search });
  const name = asked?.post?.title || 'Untitled';

  if (failed && !posts) return <LoadFailed message={failed} onRetry={load} />;

  return (
    <div className='posts'>
      <div className='posts-head'>
        <div className='tabs' role='group' aria-label='Show'>
          {VIEWS.map(([key, label]) => (
            <button
              key={key}
              type='button'
              aria-pressed={view === key}
              onClick={() => choose('state', key === 'all' ? '' : key)}
            >
              {label}
              {posts && <small>{posts.filter((post) => isIn(key, post)).length}</small>}
            </button>
          ))}
        </div>
        <button type='button' className='btn is-main' onClick={write} disabled={busy || !posts}>
          <MdOutlineEdit aria-hidden /> Write a post
        </button>
      </div>

      {/* From md up the search in the top bar does this. */}
      <input
        type='search'
        className='posts-search md:hidden'
        maxLength={200}
        value={searchTerm}
        aria-label='Search posts'
        placeholder='Search title, summary or tag'
        onChange={(event) => setSearchTerm(event.target.value)}
      />

      <div className='posts-sort'>
        <label>
          <span>Order</span>
          <select value={order} onChange={(event) => choose('order', event.target.value)}>
            <option value=''>Work first</option>
            {ORDERS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label>
          <span>Tag</span>
          <select value={tag} onChange={(event) => choose('tag', event.target.value)}>
            <option value=''>Every tag</option>
            {tag && !tags.some(([name]) => name === tag) && <option value={tag}>{tag}</option>}
            {tags.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}
          </select>
        </label>
        <button type='button' className='btn is-small' disabled={!posts} onClick={() => setAsked({ what: 'tags' })}>
          <MdOutlineSell aria-hidden /> Edit tags
        </button>
      </div>

      {message && <p role='status' className='posts-message'>{message}</p>}
      {!posts && <Loader classes='min-h-60' />}

      {posts && shown.length === 0 && (
        <p className='posts-empty'>{search ? `Nothing matches “${search}”.` : tag ? `No post here has the tag “${tag}”.` : EMPTY[view]}</p>
      )}
      {shown.length > 0 && (
        <ul className='posts-list'>
          {shown.map((post) => (
            <PostRow
              key={post.id}
              post={post}
              busy={busy}
              onCopy={() => copy(post)}
              onTrash={() => setAsked({ what: 'trash', post })}
              onRestore={() => restore(post)}
              onRemove={() => setAsked({ what: 'remove', post })}
            />
          ))}
        </ul>
      )}

      {asked?.what === 'tags' && (
        <TagsDialog tags={tags} onChanged={async () => setPosts(await listPosts())} onClose={() => setAsked(null)} />
      )}
      {asked?.what === 'trash' && (
        <Question title='Move it to the trash?' yes='Move to the trash' danger onYes={trash} onClose={() => setAsked(null)}>
          <p>
            “{name}” {asked.post.status === 'published' ? 'disappears from the site. You' : 'can be restored. You'} find it
            in the trash.
          </p>
        </Question>
      )}
      {asked?.what === 'remove' && (
        <Question title='Delete it for good?' yes='Delete for good' danger onYes={remove} onClose={() => setAsked(null)}>
          <p>“{name}” and its pictures are gone after this. There is no way back.</p>
        </Question>
      )}
    </div>
  );
};

export default Blog;
