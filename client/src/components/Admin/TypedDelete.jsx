import { useState } from 'react';
import PropTypes from 'prop-types';
import { confirmsDelete } from '../../utils/typed';
import Dialog from './Blog/Dialog';

/** Says what is lost and asks for the name of it. `onDelete` gets the name as typed. */
const TypedDelete = ({ title, name, what = 'name', children, onDelete, onDone, onClose }) => {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');

  const remove = async (event) => {
    event.preventDefault();
    setBusy(true);
    setWrong('');
    try {
      await onDelete(typed);
      onDone();
    } catch (error) {
      setWrong(error.message);
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={title}
      onClose={onClose}
      actions={
        <>
          <button type='button' className='btn' onClick={onClose}>Cancel</button>
          <button type='submit' form='typed-delete' className='btn is-danger' disabled={busy || !confirmsDelete(typed, name)}>
            {busy ? 'Deleting' : 'Delete for good'}
          </button>
        </>
      }
    >
      {children}
      <form id='typed-delete' className='ask-form' onSubmit={remove}>
        <label className='field'>
          <span>Type the {what} to confirm</span>
          <strong className='wrap-anywhere font-normal text-primary-main'>{name}</strong>
          <input type='text' autoComplete='off' value={typed} onChange={(event) => setTyped(event.target.value)} />
        </label>
        {wrong && <p role='alert' className='field-wrong'>{wrong}</p>}
      </form>
    </Dialog>
  );
};

TypedDelete.propTypes = {
  title: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  what: PropTypes.string,
  children: PropTypes.node.isRequired,
  onDelete: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default TypedDelete;
