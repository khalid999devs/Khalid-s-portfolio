import PropTypes from 'prop-types';

/** A step of the form. Without `onClick` it cannot be opened yet. */
const NumberedText = ({ number, text, onClick, active }) => (
  <button
    type='button'
    disabled={!onClick}
    aria-current={active ? 'step' : undefined}
    onClick={onClick}
    className='flex min-h-10 items-center gap-2 not-disabled:cursor-pointer'
  >
    <span
      className={`flex size-6 items-center justify-center rounded-full border text-sm transition-colors duration-300 ${
        active ? 'border-primary-main bg-primary-main text-black' : 'border-secondary-main text-secondary-light'
      }`}
    >
      {number}
    </span>
    <span className={`text-lg transition-colors duration-300 ${active ? 'text-primary-main' : 'text-secondary-light'}`}>
      {text}
    </span>
  </button>
);

NumberedText.propTypes = {
  number: PropTypes.number.isRequired,
  text: PropTypes.string.isRequired,
  onClick: PropTypes.func,
  active: PropTypes.bool.isRequired,
};

export default NumberedText;
