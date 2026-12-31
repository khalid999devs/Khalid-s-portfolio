import PropTypes from 'prop-types';

/** A section title. `loud` is the part said in the slanted serif. */
const Title = ({ children, loud, part = false }) => (
  <h2 className={`relative z-1 text-white ${part ? 'type-part' : 'type-title'}`}>
    {children} <span className='type-loud'>{loud}</span>
  </h2>
);

Title.propTypes = {
  children: PropTypes.node,
  loud: PropTypes.string,
  part: PropTypes.bool,
};

export default Title;
