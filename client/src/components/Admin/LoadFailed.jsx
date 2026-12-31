import PropTypes from 'prop-types';
import { MdRefresh } from 'react-icons/md';

/** Stands where the content would be when it did not arrive. */
const LoadFailed = ({ message, onRetry }) => (
  <div role='alert' className='grid justify-items-start gap-4 rounded-xl bg-primary-dark p-6 sm:p-8'>
    <p className='wrap-anywhere'>{message}</p>
    <button type='button' className='btn' onClick={onRetry}>
      <MdRefresh aria-hidden='true' /> Try again
    </button>
  </div>
);

LoadFailed.propTypes = {
  message: PropTypes.string.isRequired,
  onRetry: PropTypes.func.isRequired,
};

export default LoadFailed;
