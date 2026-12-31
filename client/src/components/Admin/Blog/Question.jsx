import { useState } from 'react';
import PropTypes from 'prop-types';
import Dialog from './Dialog';

/** Asks before something is done, and says in place when it did not work. */
const Question = ({ title, yes, danger = false, onYes, onClose, children }) => {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');

  const act = async () => {
    setBusy(true);
    setWrong('');
    try {
      await onYes();
    } catch (error) {
      setWrong(error.message);
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={title}
      onClose={onClose}
      busy={busy}
      actions={
        <>
          <button type='button' className='btn' disabled={busy} onClick={onClose}>Cancel</button>
          <button type='button' className={`btn ${danger ? 'is-danger' : 'is-main'}`} disabled={busy} onClick={act}>
            {yes}
          </button>
        </>
      }
    >
      {children}
      {wrong && <p role='alert' className='field-wrong'>{wrong}</p>}
    </Dialog>
  );
};

Question.propTypes = {
  title: PropTypes.string.isRequired,
  yes: PropTypes.string.isRequired,
  danger: PropTypes.bool,
  onYes: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export default Question;
