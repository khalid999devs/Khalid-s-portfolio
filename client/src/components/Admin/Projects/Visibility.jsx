import { useState } from 'react';
import PropTypes from 'prop-types';
import { MdOutlineVisibility, MdOutlineVisibilityOff } from 'react-icons/md';
import { hideProject } from '../../../axios/projects';

/** Whether visitors see the project, and the button to change it. */
const Visibility = ({ id, hidden, onChange, onWrong }) => {
  const [busy, setBusy] = useState(false);

  const flip = async () => {
    setBusy(true);
    try {
      await hideProject(id, !hidden);
      onChange(!hidden);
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
  id: PropTypes.number.isRequired,
  hidden: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  onWrong: PropTypes.func.isRequired,
};

export default Visibility;
