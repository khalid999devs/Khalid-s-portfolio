import PropTypes from 'prop-types';

/** Two squares. After copying they lie on each other, lit and with a tick. */
const CopyIcon = ({ done = false }) => (
  <svg aria-hidden='true' viewBox='0 0 20 20' className='copy-icon' data-done={done || undefined}>
    <rect x='7.75' y='1.75' width='10.5' height='10.5' />
    <rect x='1.75' y='7.75' width='10.5' height='10.5' />
    <path d='M7.2 10.3l2 2 3.7-4.4' pathLength='1' />
  </svg>
);

CopyIcon.propTypes = { done: PropTypes.bool };

export default CopyIcon;
