import PropTypes from 'prop-types';

/** The line around a box, and the squares that light up around it. */
export const Edge = () => (
  <span aria-hidden='true' className='edge'>
    <i /><i /><i /><i />
  </span>
);

/** A row of squares. */
export const Bits = ({ count, className = '' }) => (
  <span aria-hidden='true' className={`bits ${className}`}>
    {Array.from({ length: count }, (_, i) => <i key={i} />)}
  </span>
);
Bits.propTypes = { count: PropTypes.number.isRequired, className: PropTypes.string };
