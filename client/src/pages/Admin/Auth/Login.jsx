import { useEffect, useState } from 'react';
import Input from '../../../components/Forms/Input';
import AdminBar from '../../../components/Navs/Admin/AdminBar';
import { handleInputValChange } from '../../../utils/FormValidations/handleValueChange';
import PrimaryButton from '../../../components/Buttons/PrimaryButton';
import axios from 'axios';
import '../../../axios/global.js';
import { signIn } from '../../../axios/posts';
import { reqs } from '../../../axios/requests';
import { useLocation, useNavigate } from 'react-router-dom';

const Login = () => {
  const navigate = useNavigate();
  // The page of the panel that was asked for before the sign-in.
  const { from: next = '/admin', signOut = false } = useLocation().state ?? {};
  const [data, setData] = useState({ username: '', password: '' });
  const [wrong, setWrong] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (signOut) {
      axios
        .post(reqs.ADMIN_LOGOUT, null, { quiet: true })
        .catch(() => setWrong('You are still signed in, the server did not answer. Load this page again to sign out.'));
      return;
    }
    axios
      .get(reqs.IS_ADMIN_VALID, { quiet: true })
      .then(() => navigate(next, { replace: true }))
      .catch(() => {});
  }, [navigate, next, signOut]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setWrong('');
    try {
      await signIn(data.username, data.password);
      navigate(next, { replace: true });
    } catch (error) {
      setWrong(error.message);
      setBusy(false);
    }
  };

  return (
    <div className='min-h-screen'>
      <AdminBar title={'Admin Login'} loginState={true} />
      <div className='max-w-120 w-full pt-16 2xl:pt-37.5 m-auto px-4'>
        <form className='grid gap-8' onSubmit={handleSubmit}>
          <div className='bg-primary-dark px-6 py-10 sm:px-12 sm:py-14 rounded-2xl grid gap-8'>
            <Input
              label={'Username'}
              size='big'
              inputProps={{
                name: 'username',
                autoComplete: 'username',
                autoCapitalize: 'none',
                required: true,
                value: data.username,
                onChange: (e) => handleInputValChange(e, setData),
              }}
            />
            <Input
              label={'Password'}
              type={show ? 'text' : 'password'}
              show={show}
              size='big'
              onShowClick={() => setShow((show) => !show)}
              inputProps={{
                name: 'password',
                autoComplete: 'current-password',
                required: true,
                value: data.password,
                onChange: (e) => handleInputValChange(e, setData),
              }}
              alert={{ msg: wrong, state: 'error' }}
            />
          </div>
          <div className='w-full flex items-center justify-center'>
            <PrimaryButton text={busy ? 'SIGNING IN' : 'LOGIN'} type={'submit'} disabled={busy} />
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;
