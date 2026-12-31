import { useState } from 'react';
import PropTypes from 'prop-types';
import { removeAdmin } from '../../../axios/admin';
import { wordsFor } from '../../../axios/words';
import Dialog from '../Blog/Dialog';

/** The server asks for the password of the one who removes, not of the removed one. */
const RemoveAccount = ({ account, onDone, onClose }) => {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');

  const remove = async (event) => {
    event.preventDefault();
    const currentPassword = new FormData(event.currentTarget).get('password');
    setBusy(true);
    setWrong('');
    try {
      const { msg } = await removeAdmin({ id: account.id, currentPassword });
      onDone(msg);
    } catch (error) {
      setWrong(wordsFor(error));
      setBusy(false);
    }
  };

  return (
    <Dialog
      title='Remove this account?'
      onClose={onClose}
      actions={
        <>
          <button type='button' className='btn' onClick={onClose}>Cancel</button>
          <button type='submit' form='remove-account' className='btn is-danger' disabled={busy}>
            {busy ? 'Removing' : 'Remove'}
          </button>
        </>
      }
    >
      <p className='wrap-anywhere'>{account.userName} can no longer sign in here.</p>
      <form id='remove-account' className='ask-form' onSubmit={remove}>
        <label className='field'>
          <span>Your own password</span>
          <input type='password' name='password' autoComplete='current-password' required />
        </label>
        {wrong && <p role='alert' className='field-wrong'>{wrong}</p>}
      </form>
    </Dialog>
  );
};

RemoveAccount.propTypes = {
  account: PropTypes.shape({ id: PropTypes.number.isRequired, userName: PropTypes.string.isRequired }).isRequired,
  onDone: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default RemoveAccount;
