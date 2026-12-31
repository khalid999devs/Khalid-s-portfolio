import { MdClose } from 'react-icons/md';
import PropTypes from 'prop-types';

const IconedText = ({ text, Icon, onIconClick }) => {
  return (
    <div className='bg-secondary-light rounded-2xl max-w-full py-1.5 pl-3 pr-1 flex items-center gap-1.5'>
      <p className='min-w-0 text-primary-dark text-xs wrap-anywhere'>{text || 'Text'}</p>
      <button
        type='button'
        aria-label={`Remove ${text}`}
        className='text-md flex size-7 shrink-0 cursor-pointer items-center justify-center text-primary-dark'
        onClick={onIconClick}
      >
        {Icon ? <Icon /> : <MdClose />}
      </button>
    </div>
  );
};


IconedText.propTypes = {
  text: PropTypes.string,
  Icon: PropTypes.elementType,
  onIconClick: PropTypes.func,
};

export default IconedText;
