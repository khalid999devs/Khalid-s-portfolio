import { IoArrowForward } from 'react-icons/io5';
import PropTypes from 'prop-types';

const PrimaryButton = ({
  text,
  onClick,
  classes = '',
  Icon = IoArrowForward,
  type = 'button',
  state = 'normal', //normal||small
  disabled = false,
}) => {
  return (
    <button
      type={type}
      disabled={disabled}
      className={
        `${
          state === 'small' ? 'py-2.5 px-4 text-xs' : 'py-3 px-5'
        } flex items-center justify-center bg-primary-main text-body-main rounded-2xl transition-all duration-300 border hover:border-primary-main border-body-main hover:bg-body-main hover:text-primary-main gap-2 group disabled:pointer-events-none disabled:opacity-50 ${classes}`
      }
      onClick={onClick}
    >
      <span>{text}</span>
      <Icon
        className={`group-hover:text-primary-main text-body-main duration-300 ${state === 'small' ? 'text-[1rem]' : 'text-xl'}`}
      />
    </button>
  );
};


PrimaryButton.propTypes = {
  text: PropTypes.string.isRequired,
  onClick: PropTypes.func,
  classes: PropTypes.string,
  Icon: PropTypes.elementType,
  type: PropTypes.string,
  state: PropTypes.string,
  disabled: PropTypes.bool,
};

export default PrimaryButton;
