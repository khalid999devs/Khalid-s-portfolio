import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import AdminBar from '../../../components/Navs/Admin/AdminBar';
import AdminNav from '../../../components/Navs/Admin/AdminNav';
import Loader from '../../../components/utils/Loader';
import BlogStyles from '../../../components/Admin/Blog/BlogStyles';
import SignIn from '../../../components/Admin/Blog/SignIn';
import { keepSharePictures } from '../../../components/Admin/sharePictures';
import axios from 'axios';
import '../../../axios/global.js';
import { reqs } from '../../../axios/requests';
import { isDenied, onSignedOut, repeatAfterSignIn } from '../../../axios/signIn';

repeatAfterSignIn(axios, reqs.IS_ADMIN_VALID);

// The pages that have something to search.
const SEARCHED = ['projects', 'blog', 'messages', 'messaging', 'settings'];

const Admin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const cameFor = useRef(location.pathname + location.search + location.hash);
  // Writing takes the whole screen.
  const writing = useMatch('/admin/blog/:id');
  const [pageTitle, setPageTitle] = useState('Dashboard');
  // The box is in the top bar, the results are on the page.
  const [searchTerm, setSearchTerm] = useState('');
  // Another part of the panel starts without it: on a phone nothing would show why it is empty.
  const section = location.pathname.split('/')[2];
  const [searchedIn, setSearchedIn] = useState(section);
  if (section !== searchedIn) {
    setSearchedIn(section);
    setSearchTerm('');
  }

  const [signingIn, setSigningIn] = useState(null);

  // Signed out on arrival is the login page. Later it is a question over the
  // page, which keeps what was typed.
  useEffect(() => {
    let gone = false;
    let stop = () => {};
    const listen = () => {
      if (gone) return;
      stop = onSignedOut(() => new Promise((answer) => setSigningIn({ answer })));
    };
    axios.get(reqs.IS_ADMIN_VALID, { quiet: true }).then(listen, (error) => {
      if (gone) return;
      if (isDenied(error)) navigate('/admin-login', { replace: true, state: { from: cameFor.current } });
      else listen();
    });
    return () => {
      gone = true;
      stop();
    };
  }, [navigate]);

  useEffect(keepSharePictures, []);

  const signedIn = (worked) => {
    signingIn.answer(worked);
    setSigningIn(null);
  };
  const question = signingIn && <SignIn onDone={() => signedIn(true)} onClose={() => signedIn(false)} />;

  const page = <Outlet context={{ setPageTitle, searchTerm, setSearchTerm }} />;

  if (writing) {
    return (
      <div className='admin-part bg-body-main min-h-screen w-full'>
      <BlogStyles />
        <Suspense fallback={<Loader classes='min-h-screen' />}>{page}</Suspense>
        {question}
      </div>
    );
  }

  return (
    <div className='admin-part bg-body-main min-h-screen w-full'>
      <BlogStyles />
      <AdminBar
        title={pageTitle}
        searchTerm={searchTerm}
        onSearch={SEARCHED.includes(section) ? setSearchTerm : undefined}
      />
      <div className='mt-7 sec-x-padding screen-max-width flex flex-col gap-y-6 lg:flex-row gap-x-10 h-full w-full'>
        <div className='lg:max-w-46.25 w-full lg:min-h-100'>
          <AdminNav />
        </div>

        <div className='w-full min-w-0 min-h-100'>
          <Suspense fallback={<Loader classes='min-h-60' />}>{page}</Suspense>
        </div>
      </div>
      {question}
    </div>
  );
};

export default Admin;
