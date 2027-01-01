import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useLenis } from 'lenis/react';
import PropTypes from 'prop-types';
import NavLogo from './Admin/NavLogo';
import { pageNavLinks } from '../../Constants';
import { isUpwork } from '../../config';
import { resumeUrl } from '../../assets';
import { useAppContext } from '../../hooks/useAppContext';
import { closeMap, openMap, pointAt } from '../../animations/passage';
import { openModal } from '../../utils/modal';
import Address from '../Contact/Address';
import Socials from '../Contact/Socials';

const CLOSE_MS = 260;

/** Where the light leaves a name for its star. On an upright screen the names stand below it. */
const endOf = (link) => {
  if (innerWidth <= innerHeight) return null;
  const { right, top, height } = link.getBoundingClientRect();
  return [right + 18, top + height * 0.56];
};

/** The menu is a map: behind it stands the galaxy, and every page is one of its stars. */
const PageNav = ({ opener, onClosed }) => {
  const dialog = useRef(null);
  const closer = useRef(null);
  const list = useRef(null);
  const [closing, setClosing] = useState(false);
  const { pathname } = useLocation();
  const [start] = useState(pathname);
  const lenis = useLenis();
  const { settings, appData } = useAppContext();
  const resume = resumeUrl(settings);

  // On the way to another page the galaxy stays, and the visitor flies through it.
  const close = useCallback((leaving) => {
    if (!leaving) closeMap();
    setClosing(true);
  }, []);

  const onPage = (path) => {
    if (path === start) lenis?.scrollTo(0, { force: true, immediate: true });
    close(path !== start);
  };

  const rest = useCallback(() => {
    const here = list.current?.querySelector('[aria-current]');
    pointAt(start, here && endOf(here));
  }, [start]);

  // In layout effects, since focus can only go back while the dialog is in the page.
  useLayoutEffect(() => {
    const element = dialog.current;
    const button = opener.current;
    const root = document.documentElement;
    const onBack = () => close(window.location.pathname !== start);
    // Only the keyboard needs the ring. Safari would draw it after a tap too.
    const focusVisible = button?.matches(':focus-visible');
    const shut = openModal(element, () => close());
    closer.current.focus({ preventScroll: true, focusVisible });
    root.style.overflow = 'hidden';
    window.addEventListener('popstate', onBack);
    return () => {
      root.style.overflow = '';
      window.removeEventListener('popstate', onBack);
      shut();
      button?.focus({ preventScroll: true });
    };
  }, [close, opener, start]);

  useEffect(() => {
    openMap();
    pointAt(start, null);
    const timer = setTimeout(rest, 700);
    window.addEventListener('resize', rest);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', rest);
    };
  }, [start, rest]);

  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(onClosed, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing, onClosed]);

  return (
    <dialog
      ref={dialog}
      aria-label='Menu'
      data-closing={closing || undefined}
      data-lenis-prevent
      className='menu'
    >
      <div className='flex min-h-full flex-col story-frame'>
        <div className='flex h-18 shrink-0 items-center side:h-14 justify-between'>
          <NavLogo onClick={() => close(start !== '/')} />
          <button ref={closer} type='button' aria-label='Close menu' className='-m-3 cursor-pointer p-3 menu-close' onClick={() => close()}>
            <span className='menu-sign'>{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
          </button>
        </div>

        <nav aria-label='Menu' className={`mt-auto pt-[min(20svh,100svh-31rem)] landscape:my-auto landscape:pt-0 ${isUpwork ? 'pb-12 landscape:pb-0' : ''}`}>
          <ul ref={list} className='menu-list' onPointerLeave={rest}>
            {pageNavLinks.map(({ title, path, note }, i) => (
              <li key={path} style={{ '--at': i }}>
                <NavLink
                  to={path}
                  end
                  className='menu-link'
                  onClick={() => onPage(path)}
                  onPointerEnter={(event) => pointAt(path, endOf(event.currentTarget))}
                  onFocus={(event) => pointAt(path, endOf(event.currentTarget))}
                >
                  {title}
                  <span className='menu-note'>{note?.(appData.projects)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {!isUpwork && (
          <div className='menu-foot'>
            <Address small />
            <div className='flex flex-wrap items-baseline gap-x-[clamp(0.8rem,10vw-1.2rem,1.75rem)] gap-y-3 type-note side:gap-x-[clamp(0.9rem,2.6vw,1.75rem)]'>
              {resume && (
                <a href={resume} target='_blank' rel='noopener noreferrer' className='story-link'>My CV</a>
              )}
              <Socials />
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
};

PageNav.propTypes = {
  opener: PropTypes.shape({ current: PropTypes.object }).isRequired,
  onClosed: PropTypes.func.isRequired,
};

export default PageNav;
