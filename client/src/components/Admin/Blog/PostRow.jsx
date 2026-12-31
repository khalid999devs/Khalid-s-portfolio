import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { MdContentCopy, MdDeleteForever, MdDeleteOutline, MdOpenInNew, MdRestore } from 'react-icons/md';
import { reqFileWrapper } from '../../../axios/requests';
import State from './State';
import { dateLine, stateOf } from './when';

/** One post in the list. The whole row opens it, the buttons stand above that. */
const PostRow = ({ post, busy, onCopy, onTrash, onRestore, onRemove }) => {
  const state = stateOf(post);
  const title = post.title || 'Untitled';

  return (
    <li className='post-line'>
      <div className='post-line-cover'>
        {post.cover ? (
          <img src={reqFileWrapper(post.cover)} alt='' loading='lazy' />
        ) : (
          <span aria-hidden>{[...title][0]}</span>
        )}
      </div>
      <div className='post-line-words'>
        <h2>
          <Link to={`/admin/blog/${post.id}`} data-untitled={!post.title || undefined}>{title}</Link>
        </h2>
        <p className='post-line-facts'>
          <State state={state} />
          <span>{dateLine(post)}</span>
          {post.readingMinutes > 0 && <span>{post.readingMinutes} min</span>}
          {post.tags.length > 0 && <span className='post-line-tags'>{post.tags.join(', ')}</span>}
        </p>
      </div>
      <div className='post-line-actions'>
        {state === 'published' && (
          <a className='tool' href={`/blog/${post.slug}`} target='_blank' rel='noopener' aria-label={`Open “${title}” on the site`} title='Open on the site'>
            <MdOpenInNew aria-hidden />
          </a>
        )}
        {state === 'trash' ? (
          <>
            <button type='button' className='tool' disabled={busy} onClick={onRestore} aria-label={`Restore “${title}”`} title='Restore'>
              <MdRestore aria-hidden />
            </button>
            <button type='button' className='tool' onClick={onRemove} aria-label={`Delete “${title}” for good`} title='Delete for good'>
              <MdDeleteForever aria-hidden />
            </button>
          </>
        ) : (
          <>
            <button type='button' className='tool' disabled={busy} onClick={onCopy} aria-label={`Duplicate “${title}”`} title='Duplicate'>
              <MdContentCopy aria-hidden />
            </button>
            <button type='button' className='tool' onClick={onTrash} aria-label={`Move “${title}” to the trash`} title='Move to the trash'>
              <MdDeleteOutline aria-hidden />
            </button>
          </>
        )}
      </div>
    </li>
  );
};

PostRow.propTypes = {
  post: PropTypes.object.isRequired,
  busy: PropTypes.bool.isRequired,
  onCopy: PropTypes.func.isRequired,
  onTrash: PropTypes.func.isRequired,
  onRestore: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
};

export default PostRow;
