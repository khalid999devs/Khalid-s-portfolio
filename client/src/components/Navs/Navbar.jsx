import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import NavLogo from './Admin/NavLogo';
import PageNav from './PageNav';
import { mail } from '../Contact/contact';
import { isUpwork } from '../../config';
import { upworkedSocialLinks } from '../../Constants';
import { resumeUrl } from '../../assets';
import { useAppContext } from '../../hooks/useAppContext';

// The CV is underlined from the start, so the page you are on has the small square of the menu.
const link =
  'bar-link text-onPrimary-main underline-offset-[0.4em] transition-colors hover:text-white hover:underline aria-[current=page]:text-white';

const Navbar = () => {
  const opener = useRef(null);
  const [menu, setMenu] = useState(false);
  const [away, setAway] = useState(false);
  const [lifted, setLifted] = useState(false);
  const { settings } = useAppContext();
  const resume = resumeUrl(settings);

  // Out of the way while reading on, back with the first move up.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return;
      setAway(y > last && y > 120);
      setLifted(y > 24);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header
        className={`bar pointer-none fixed top-0 left-0 z-60 w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] has-focus-visible:translate-y-0 ${
          away ? '-translate-y-[calc(100%+1.5rem)]' : ''
        }`}
      >
        {/* Solid behind the links, soft only below them. */}
        <div
          className={`absolute inset-x-0 top-0 h-28 bg-linear-to-b from-body-main from-50% to-transparent transition-opacity duration-300 ${
            lifted ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div className='relative flex h-18 items-center justify-between gap-6 story-frame'>
          <NavLogo />
          <div className='flex items-center gap-8 type-note pointer-all transition-opacity delay-500 duration-700 starting:opacity-0'>
            <nav aria-label='Pages' className='hidden gap-8 sm:flex'>
              {!isUpwork && resume && (
                <a href={resume} target='_blank' rel='noopener noreferrer' className={`${link} text-white! underline decoration-white/50 hover:decoration-white`}>
                  My CV
                </a>
              )}
              <NavLink to='/projects' className={link}>My projects</NavLink>
              {isUpwork ? (
                <a href={upworkedSocialLinks[0].path} target='_blank' rel='noopener noreferrer' className={link}>GitHub</a>
              ) : (
                <a href={mail('Hello Khalid')} className={link}>Email me</a>
              )}
            </nav>
            {/* Larger than it looks, and its squares still end at the frame. */}
            <button
              ref={opener}
              type='button'
              aria-label='Open menu'
              aria-haspopup='dialog'
              className='-m-3 cursor-pointer p-3'
              onClick={() => setMenu(true)}
            >
              <span className='menu-sign'>{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
            </button>
          </div>
        </div>
      </header>
      {menu && <PageNav opener={opener} onClosed={() => setMenu(false)} />}
    </>
  );
};

export default Navbar;
