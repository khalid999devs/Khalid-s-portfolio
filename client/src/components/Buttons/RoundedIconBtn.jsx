import { MdEdit } from 'react-icons/md';
import PropTypes from 'prop-types';

const RoundedIconBtn = ({ Icon, classes, onClick, label }) => {
  return (
    <button
      type='button'
      aria-label={label}
      title={label}
      className={
        'size-8 rounded-full pointer-coarse:size-10 bg-primary-dark text-white text-md transition-all duration-300 hover:bg-black flex items-center justify-center ' +
        classes
      }
      onClick={onClick}
    >
      {Icon ? <Icon /> : <MdEdit />}
    </button>
  );
};


RoundedIconBtn.propTypes = {
  Icon: PropTypes.elementType,
  classes: PropTypes.string,
  onClick: PropTypes.func,
  label: PropTypes.string,
};

export default RoundedIconBtn;
