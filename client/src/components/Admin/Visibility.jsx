import { useState } from 'react';
import PropTypes from 'prop-types';
import { MdOutlineVisibility, MdOutlineVisibilityOff } from 'react-icons/md';

/** Whether visitors see something, and the button to change it. `onFlip` saves what it gets. */
const Visibility = ({ hidden, onFlip, onWrong }) => {
  const [busy, setBusy] = useState(false);

  const flip = async () => {
    setBusy(true);
    try {
      await onFlip(!hidden);
    } catch (error) {
      onWrong(error.message);
    }
    setBusy(false);
  };

  return (
    <div className='flex items-center justify-between gap-3'>
      <span className='post-state text-sm' data-state={hidden ? 'draft' : 'published'}>
        {hidden ? 'Hidden' : 'On the site'}
      </span>
      <button type='button' className='btn is-small' disabled={busy} onClick={flip}>
        {hidden ? <MdOutlineVisibility aria-hidden='true' /> : <MdOutlineVisibilityOff aria-hidden='true' />}
        {hidden ? 'Show' : 'Hide'}
      </button>
    </div>
  );
};

Visibility.propTypes = {
  hidden: PropTypes.bool.isRequired,
  onFlip: PropTypes.func.isRequired,
  onWrong: PropTypes.func.isRequired,
};

export default Visibility;
