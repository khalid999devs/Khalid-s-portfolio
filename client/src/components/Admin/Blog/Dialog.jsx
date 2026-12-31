import { useId, useLayoutEffect, useRef } from 'react';
import PropTypes from 'prop-types';

/** A question over the page. The browser keeps the focus inside and closes it with Escape.
 *  `busy` keeps it open: what runs cannot be called back. */
const Dialog = ({ title, children, actions, onClose, wide = false, busy = false }) => {
  const ref = useRef(null);
  const pressed = useRef(null);
  const titleId = useId();

  const close = () => {
    if (!busy) onClose();
  };

  // Closed while it is still in the page, or the focus does not go back to the button.
  useLayoutEffect(() => {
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
        close();
      }}
      // Chrome closes on a second Escape without asking.
      onClose={({ target }) => {
        if (target !== ref.current || !target.isConnected) return;
        if (busy) target.showModal();
        else onClose();
      }}
      onPointerDown={({ target }) => {
        pressed.current = target;
      }}
      // Not when text was selected and the pointer let go outside.
      onClick={({ target }) => {
        if (target === ref.current && pressed.current === target) close();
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
  busy: PropTypes.bool,
};

export default Dialog;
