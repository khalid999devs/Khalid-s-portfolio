import { useEffect, useSyncExternalStore } from 'react';
import { isRouteErrorResponse, useLocation, useRouteError } from 'react-router-dom';
import { arrive } from '../animations/passage';
import Dotted from '../components/Squares/Dotted';
import Logo from '../components/Logo/Logo';
import Loud from '../components/Text/Loud';
import { isUpwork } from '../config';
import { connection, onConnection } from '../utils/connection';

const link = 'type-body story-button';

const wordsFor = (broke, panel, offline) => {
  if (offline) return 'This page opens by itself when your internet is back.';
  if (!broke) return 'The address may have a typo, or I moved something. You didn’t break anything.';
  if (panel) return 'Load the page again. What you wrote in a blog post is kept on this device.';
  return 'That one is on me. Loading the page again usually helps.';
};

/** For an unknown address, and for a page that broke. Stands without the app around it. */
const ErrorPage = () => {
  const panel = /^\/admin(?:\/|$)/.test(useLocation().pathname);
  const error = useRouteError();
  const broke = Boolean(error) && !(isRouteErrorResponse(error) && error.status === 404);

  const offline = useSyncExternalStore(onConnection, connection, () => '') === 'offline' && broke;
  useEffect(() => {
    if (!offline) return undefined;
    const onOnline = () => location.reload();
    addEventListener('online', onOnline);
    return () => removeEventListener('online', onOnline);
  }, [offline]);

  // It may take the place of a page that is still behind the galaxy.
  useEffect(() => {
    arrive(false);
  }, []);

  useEffect(() => {
    document.title = `${broke ? 'Something broke' : 'Page not found'} | Khalid Ahammed`;
  }, [broke]);

  return (
    <main className='flex min-h-svh flex-col bg-body-main page pt-0'>
      {/* The Upwork copy answers unknown addresses with 200. */}
      <meta name='robots' content='noindex' />
      <div className='flex h-18 shrink-0 items-center story-frame'>
        <a href='/' aria-label='Khalid Ahammed, home' className='-m-3 p-3'>
          <Logo />
        </a>
      </div>
      <div className='flex grow flex-col justify-end gap-8 pt-4 pb-10 story-frame lg:pb-14 low:gap-5 low:pb-6'>
        {!broke && <Dotted className='min-h-24 w-full grow basis-0'>404</Dotted>}
        <div className='grid gap-6'>
          <h1 className='fit-room'>
            <span className='type-title block'>{offline ? 'You’re' : broke ? 'Something' : 'This page'}</span>{' '}
            <Loud most='min(10rem, 26svh)'>{offline ? 'offline' : broke ? 'broke here' : 'isn’t here'}</Loud>
          </h1>
          <div className='page-grid'>
            <div className='page-text'>
              <p className='type-lead max-w-md text-onPrimary-main'>
                {wordsFor(broke, panel, offline)}
              </p>
              <div className='mt-7 story-pair'>
                {broke && (
                  <button type='button' className={link} onClick={() => window.location.reload()}>Load it again</button>
                )}
                {panel ? (
                  <a href='/admin' className={link} data-line={broke || undefined}>Back to the panel</a>
                ) : (
                  <>
                    <a href='/' className={link} data-line={broke || undefined}>Home</a>
                    <a href='/projects' className={link} data-line>See my projects</a>
                    {!isUpwork && <a href='/contact' className={link} data-line>Write to me</a>}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default ErrorPage;
