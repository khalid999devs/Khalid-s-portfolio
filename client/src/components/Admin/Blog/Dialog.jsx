import { useEffect, useId, useRef } from 'react';
import PropTypes from 'prop-types';

/** A question over the page. The browser keeps the focus inside and closes it with Escape. */
const Dialog = ({ title, children, actions, onClose, wide = false }) => {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`ask ${wide ? 'is-wide' : ''}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className='ask-inside'>
        <h2 id={titleId}>{title}</h2>
        {children}
        <div className='ask-actions'>{actions}</div>
      </div>
    </dialog>
  );
};

Dialog.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
  actions: PropTypes.node.isRequired,
  onClose: PropTypes.func.isRequired,
  wide: PropTypes.bool,
};

export default Dialog;
