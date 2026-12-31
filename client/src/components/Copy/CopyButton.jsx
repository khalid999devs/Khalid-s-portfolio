import PropTypes from 'prop-types';
import { useCopy } from '../../hooks/useCopy';
import CopyIcon from './CopyIcon';

const DONE = 'Copied';

/** Takes `text` along. `label` says what, beside the icon while it is pointed at. */
const CopyButton = ({ text, label, className = '' }) => {
  const [said, copy] = useCopy(DONE);

  return (
    <button type='button' aria-label={said || label} data-said={said || undefined} className={`copy ${className}`} onClick={() => copy(text)}>
      <CopyIcon done={said === DONE} />
      <span aria-live='polite' className='type-note'>{said || label}</span>
    </button>
  );
};

CopyButton.propTypes = {
  text: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  className: PropTypes.string,
};

export default CopyButton;
