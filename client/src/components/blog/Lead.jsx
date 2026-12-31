import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { prefetchPostOnHover } from '../../api/posts';
import { postPath } from '../../Constants/routes';
import Picture from '../Squares/Picture';
import Headline from './Headline';
import { isWide } from './list';
import Meta from './Meta';
import { coverOf, frameOf } from './pictures';

/** One post, large. A high cover stands on the first line, a wide one on the second. */
const Lead = ({ post, label, eager = false }) => {
  const wide = isWide(post);
  const cover = coverOf(post, wide ? '(min-width: 768px) 60vw, 92vw' : '(min-width: 768px) 30vw, 92vw');
  return (
    <Link
      to={postPath(post)}
      className={`lead group page-grid pointer-all ${wide ? 'is-wide' : ''}`}
      onPointerEnter={prefetchPostOnHover(post.slug)}
    >
      {cover.src && (
        <Picture {...cover} alt='' eager={eager} className='lead-cover' style={frameOf(post.coverSize)} />
      )}
      <div className={`lead-words ${cover.src ? '' : 'is-alone'}`}>
        {label && <p className='type-lead mb-5 text-onPrimary-main'>{label}</p>}
        <div className='fit-room'>
          <Headline most={wide ? '9rem' : '10rem'}>{post.title}</Headline>
        </div>
        {post.summary && <p className='type-lead mt-7 max-w-xl wrap-anywhere text-onPrimary-main md:mt-9'>{post.summary}</p>}
        <Meta post={post} className='mt-6' />
      </div>
    </Link>
  );
};

Lead.propTypes = { post: PropTypes.object.isRequired, label: PropTypes.string, eager: PropTypes.bool };

export default Lead;
