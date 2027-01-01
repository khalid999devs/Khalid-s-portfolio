import { useState } from 'react';
import PropTypes from 'prop-types';
import { createThing } from '../../../axios/lab';
import Dialog from '../Blog/Dialog';
import { MOST } from './fields';

/** Asks for the name, the one thing a new one needs. */
const AddThing = ({ onAdded, onClose }) => {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');

  const add = async (event) => {
    event.preventDefault();
    setBusy(true);
    setWrong('');
    try {
      onAdded(await createThing(name));
    } catch (error) {
      setWrong(error.message);
      setBusy(false);
    }
  };

  return (
    <Dialog
      title='Add to the lab'
      onClose={onClose}
      actions={
        <>
          <button type='button' className='btn' onClick={onClose}>Cancel</button>
          <button type='submit' form='add-thing' className='btn is-main' disabled={busy || !name.trim()}>{busy ? 'Adding' : 'Add it'}</button>
        </>
      }
    >
      <p>Give it a name. The rest comes on the next page, and nobody sees it before you show it.</p>
      <form id='add-thing' className='ask-form' onSubmit={add}>
        <label className='field'>
          <span>Name</span>
          <input type='text' autoComplete='off' maxLength={MOST.name} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        {wrong && <p role='alert' className='field-wrong'>{wrong}</p>}
      </form>
    </Dialog>
  );
};

AddThing.propTypes = { onAdded: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired };

export default AddThing;
