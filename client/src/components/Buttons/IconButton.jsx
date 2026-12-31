import { MdNotificationsNone } from 'react-icons/md';
import PropTypes from 'prop-types';

/** The bell in the top bar of the admin panel. */
const IconButton = ({ onClick, label, expanded }) => (
  <button
    type='button'
    aria-label={label}
    aria-expanded={expanded}
    title={label}
    className='relative flex h-7.75 w-8.25 cursor-pointer items-center justify-center rounded-[10px] border border-secondary-light text-xl text-secondary-light transition-colors duration-300 before:absolute before:-inset-1.5 hover:bg-secondary-light hover:text-body-main'
    onClick={onClick}
  >
    <MdNotificationsNone aria-hidden='true' />
  </button>
);

IconButton.propTypes = {
  onClick: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
  expanded: PropTypes.bool.isRequired,
};

export default IconButton;
