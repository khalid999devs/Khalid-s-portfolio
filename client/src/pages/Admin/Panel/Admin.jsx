import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import AdminBar from '../../../components/Navs/Admin/AdminBar';
import AdminNav from '../../../components/Navs/Admin/AdminNav';
import Loader from '../../../components/utils/Loader';
import BlogStyles from '../../../components/Admin/Blog/BlogStyles';
import SignIn from '../../../components/Admin/Blog/SignIn';
import axios from 'axios';
import '../../../axios/global.js';
import { reqs } from '../../../axios/requests';
import { isDenied, onSignedOut, repeatAfterSignIn } from '../../../axios/signIn';

repeatAfterSignIn(axios, reqs.IS_ADMIN_VALID);

const Admin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const cameFor = useRef(location.pathname + location.search);
  // Writing takes the whole screen.
  const writing = useMatch('/admin/blog/:id');
  const [pageTitle, setPageTitle] = useState('Dashboard');
  /**
   * The search box lives in the top bar but the results belong to whichever
   * page is mounted, so the term is held here and handed to both.
   *
   * It was previously rendered as `<Searchinput />` with no props at all, so
   * typing in it did nothing whatsoever.
   */
  const [searchTerm, setSearchTerm] = useState('');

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
        onSearch={setSearchTerm}
      />
      <div className='mt-7 sec-x-padding screen-max-width flex flex-col gap-y-6 lg:flex-row gap-x-10 h-full w-full'>
        <div className='lg:max-w-46.25 w-full lg:min-h-100'>
          <AdminNav />
        </div>

        <div className='w-full min-w-0 min-h-100'>
          {/*
            `searchTerm` is passed down rather than each page owning its own
            box, so the one in the top bar filters whatever is on screen.
            Pages that have nothing to search simply ignore it.
          */}
          <Suspense fallback={<Loader classes='min-h-60' />}>{page}</Suspense>
        </div>
      </div>
      {question}
    </div>
  );
};

export default Admin;
