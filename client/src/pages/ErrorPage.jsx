import { useEffect } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { arrive } from '../animations/passage';
import Dotted from '../components/Squares/Dotted';
import Logo from '../components/Logo/Logo';
import Loud from '../components/Text/Loud';
import { isUpwork } from '../config';

const link = 'type-body story-button';

/** For an unknown address, and for a page that broke. Stands without the app around it. */
const ErrorPage = () => {
  const error = useRouteError();
  const broke = Boolean(error) && !(isRouteErrorResponse(error) && error.status === 404);

  // It may take the place of a page that is still behind the galaxy.
  useEffect(() => {
    arrive(false);
  }, []);

  useEffect(() => {
    document.title = `${broke ? 'Something broke' : 'Page not found'} | Khalid Ahammed`;
  }, [broke]);

  return (
    <main className='flex min-h-svh flex-col bg-body-main page pt-0'>
      {/* The host answers unknown addresses with 200. */}
      <meta name='robots' content='noindex' />
      <div className='flex h-18 shrink-0 items-center story-frame'>
        <a href='/' aria-label='Khalid Ahammed, home' className='-m-2 p-2'>
          <Logo />
        </a>
      </div>
      <div className='flex grow flex-col justify-end gap-8 pt-4 pb-10 story-frame lg:pb-14'>
        {!broke && <Dotted className='min-h-24 w-full grow basis-0'>404</Dotted>}
        <div className='grid gap-6'>
          <h1 className='fit-room'>
            <span className='type-title block'>{broke ? 'Something' : 'This page'}</span>{' '}
            <Loud most='min(10rem, 26svh)'>{broke ? 'broke here' : "isn't here"}</Loud>
          </h1>
          <div className='page-grid'>
            <div className='page-text'>
              <p className='type-lead max-w-md text-onPrimary-main'>
                {broke
                  ? "That one is on me. Loading the page again usually helps."
                  : "The address may have a typo, or I moved something. You didn't break anything."}
              </p>
              <div className='mt-7 flex flex-wrap gap-3'>
                {broke && (
                  <button type='button' className={link} onClick={() => window.location.reload()}>Load it again</button>
                )}
                <a href='/' className={link} data-line={broke || undefined}>Home</a>
                <a href='/projects' className={link} data-line>See my projects</a>
                {!isUpwork && <a href='/contact' className={link} data-line>Write to me</a>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default ErrorPage;
