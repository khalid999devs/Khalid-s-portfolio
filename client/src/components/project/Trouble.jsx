import PropTypes from 'prop-types';

/** What stands in for content that did not arrive. */
const Trouble = ({ as: Tag = 'p', children, onRetry }) => (
  <div role='alert' className='border-t border-white/20 pt-6 pointer-all'>
    <Tag className='type-item max-w-xl'>{children}</Tag>
    <button type='button' className='type-body mt-6 story-button' onClick={onRetry}>
      Try again
    </button>
  </div>
);

Trouble.propTypes = {
  as: PropTypes.elementType,
  children: PropTypes.node.isRequired,
  onRetry: PropTypes.func.isRequired,
};

export default Trouble;
