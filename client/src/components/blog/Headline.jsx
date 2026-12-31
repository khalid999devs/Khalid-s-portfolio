import PropTypes from 'prop-types';
import { shiftOf } from '../Text/fit';
import { headlineOf } from './lines';

/** The title of a post in the slanted serif, as large as its column and its length allow. */
const Headline = ({ as: Tag = 'h2', children, most, className = '' }) => {
  const { lines, wide, narrow, rows } = headlineOf(children);
  return (
    <Tag
      className={`post-headline ${className}`}
      style={{
        '--wide': wide,
        '--narrow': narrow,
        '--rows-wide': rows.wide,
        '--rows-narrow': rows.narrow,
        ...(most ? { '--most': most } : {}),
      }}
    >
      {lines.map((parts, i) => (
        <span key={i}>
          {parts.map((part, j) => (
            <span key={j} style={{ '--shift': `${shiftOf(part)}em` }}>
              {(i > 0 || j > 0) && ' '}
              {part}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
};

Headline.propTypes = {
  as: PropTypes.elementType,
  children: PropTypes.string.isRequired,
  most: PropTypes.string,
  className: PropTypes.string,
};

export default Headline;
