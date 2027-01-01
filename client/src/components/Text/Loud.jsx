import PropTypes from 'prop-types';
import { curved } from '../../utils/present';
import { roomOf, shiftOf, splitOf } from './fit';

// A line longer than this would be small on one line, so it takes two.
const LONG = 7.4;
const LONG_ON_PHONE = 5;
// A short last word does not stand alone, the line gets a little smaller instead.
const SHORT = 3;

/**
 * Text in the slanted serif, as large as its column allows. The parent needs
 * the class `fit-room`.
 */
const Loud = ({ as: Tag = 'span', children, className = '', most }) => {
  const text = curved(children).trim();
  const lines = splitOf(text);
  const [one, two] = [roomOf(text), Math.max(...lines.map(roomOf))];
  const split = lines.length < 2 || one <= (lines[1].length > SHORT ? LONG_ON_PHONE : 6.5) ? 'never' : one <= LONG ? 'phone' : 'always';
  return (
    <Tag
      data-split={split}
      className={`type-fit ${className}`}
      style={{
        '--wide': split === 'always' ? two : one,
        '--narrow': split === 'never' ? one : two,
        ...(most ? { '--most': most } : {}),
      }}
    >
      {(split === 'never' ? [text] : lines).map((line, i) => (
        <span key={i} style={{ '--shift': `${shiftOf(line)}em` }}>
          {i > 0 && ' '}
          {line}
        </span>
      ))}
    </Tag>
  );
};

Loud.propTypes = {
  as: PropTypes.elementType,
  children: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  className: PropTypes.string,
  most: PropTypes.string,
};

export default Loud;
