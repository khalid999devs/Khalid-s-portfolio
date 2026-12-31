import { useEffect } from 'react';
import PropTypes from 'prop-types';

// Long enough to read, and what went wrong stays until it is closed.
const SHOWN_FOR = 5000;
const MARKS = { success: 'bg-[#7fc8a0]', error: 'bg-red-400', normal: 'bg-secondary-light' };

/** How something went, in a line at the bottom of an admin page. */
const Popup = ({ text, type = 'normal', state, setPopup, loading = false }) => {
  useEffect(() => {
    if (!state || loading || type === 'error') return undefined;
    const timer = setTimeout(() => setPopup((now) => ({ ...now, state: false })), SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [state, loading, type, text, setPopup]);

  return (
    <div role='status' className='pointer-events-none fixed inset-x-4 bottom-5 z-50 flex justify-center'>
      {state && (
        <div className='pointer-events-auto flex max-w-xl items-center gap-4 rounded-lg border border-secondary-main bg-[#1b1b1d] py-2.5 pr-2.5 pl-4 text-sm box-big-shadow'>
          <span aria-hidden='true' className={`size-1.75 shrink-0 ${MARKS[type]} ${loading ? 'animate-pulse' : ''}`} />
          <p className='max-h-[40vh] min-w-0 overflow-y-auto py-1.5 wrap-anywhere'>{text}</p>
          {!loading && (
            <button type='button' className='btn is-small' onClick={() => setPopup((now) => ({ ...now, state: false }))}>
              Close
            </button>
          )}
        </div>
      )}
    </div>
  );
};

Popup.propTypes = {
  text: PropTypes.string,
  type: PropTypes.oneOf(['normal', 'success', 'error']),
  state: PropTypes.bool,
  setPopup: PropTypes.func.isRequired,
  loading: PropTypes.bool,
};

export default Popup;
