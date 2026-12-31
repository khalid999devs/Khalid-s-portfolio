import { useState } from 'react';
import PropTypes from 'prop-types';
import { signIn } from '../../../axios/posts';
import Dialog from './Dialog';

/** Signs in again without leaving the text. A session lasts an hour, a post takes longer. */
const SignIn = ({ onDone, onClose }) => {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      await signIn(data.get('username'), data.get('password'));
      onDone();
    } catch (error) {
      setMessage(error.message);
      setBusy(false);
    }
  };

  return (
    <Dialog
      title='Sign in again'
      onClose={onClose}
      actions={
        <>
          <button type='button' className='btn' onClick={onClose}>Later</button>
          <button type='submit' form='sign-in-again' className='btn is-main' disabled={busy}>
            {busy ? 'Signing in' : 'Sign in'}
          </button>
        </>
      }
    >
      <p>Your session ended. Everything you typed stays here, and it is saved as soon as you are back.</p>
      <form id='sign-in-again' className='ask-form' onSubmit={submit}>
        <label className='field'>
          <span>Username</span>
          <input type='text' name='username' autoComplete='username' required />
        </label>
        <label className='field'>
          <span>Password</span>
          <input type='password' name='password' autoComplete='current-password' required />
        </label>
        {message && <p role='alert' className='field-wrong'>{message}</p>}
      </form>
    </Dialog>
  );
};

SignIn.propTypes = {
  onDone: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default SignIn;
