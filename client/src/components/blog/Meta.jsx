import PropTypes from 'prop-types';
import { fullDate, minutesToRead } from './list';

/** When a post was written and how long it takes. */
const Meta = ({ post, className = '' }) => {
  const date = fullDate(post.publishedAt);
  return (
    <p className={`post-meta ${className}`}>
      {date && <time dateTime={post.publishedAt}>{date}</time>} <span>{minutesToRead(post.minutes)} to read</span>
    </p>
  );
};

Meta.propTypes = { post: PropTypes.object.isRequired, className: PropTypes.string };

export default Meta;
