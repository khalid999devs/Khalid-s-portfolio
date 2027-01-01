import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import PropTypes from 'prop-types';
import { FaEllipsis } from 'react-icons/fa6';
import PlaceIcon from './PlaceIcon';

// How many links have room behind the first one, the widest screen first.
const ROOM = [['(min-width: 1280px)', 6], ['(min-width: 1024px)', 5], ['(min-width: 640px)', 8], ['(min-width: 380px)', 4]];
const roomNow = () => ROOM.find(([query]) => matchMedia(query).matches)?.[1] ?? 3;
const onResize = (tell) => {
  window.addEventListener('resize', tell);
  return () => window.removeEventListener('resize', tell);
};

const round = 'group relative flex h-11 min-w-11 items-center justify-center gap-2 rounded-full transition-colors hover:bg-white/15';

// Its name while only the icon is there. Hidden from readers, the link says it already.
const Tip = ({ children }) => (
  <span
    aria-hidden='true'
    className='pointer-none absolute bottom-full left-1/2 mb-3 -translate-x-1/2 [@media(max-height:30rem)]:right-0 [@media(max-height:30rem)]:left-auto [@media(max-height:30rem)]:translate-x-0 rounded-full border border-white/20 bg-body-main px-3 py-1.5 whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:group-hover:opacity-0'
  >
    {children}
  </span>
);
Tip.propTypes = { children: PropTypes.node };

/**
 * The links of a project at the bottom of the screen while the ones under the
 * title (`from`) are scrolled away, until the end of the page (`until`) comes.
 */
const ProjectBar = ({ links, title, from, until }) => {
  const [passed, setPassed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [held, setHeld] = useState(false);
  const [more, setMore] = useState(false);
  const bar = useRef(null);
  const list = useId();
  const room = useSyncExternalStore(onResize, roomNow, () => 3);

  // Whoever is inside with the keyboard is not thrown out by a scroll.
  const there = (passed && !ended) || held;
  if (!there && more) setMore(false);

  useEffect(() => {
    const last = (entries) => entries[entries.length - 1];
    const start = new IntersectionObserver((entries) => {
      const { isIntersecting, boundingClientRect } = last(entries);
      setPassed(!isIntersecting && boundingClientRect.top < 0);
    });
    // The area reaches far above the screen, so a jump past the end counts too.
    const end = new IntersectionObserver((entries) => setEnded(last(entries).isIntersecting), { rootMargin: '99999px 0px 0px' });
    if (from.current) start.observe(from.current);
    if (until.current) end.observe(until.current);
    return () => {
      start.disconnect();
      end.disconnect();
    };
  }, [from, until]);

  useEffect(() => {
    if (!more) return undefined;
    const onPress = (event) => !bar.current.contains(event.target) && setMore(false);
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setMore(false);
      bar.current.querySelector('[aria-expanded]')?.focus();
    };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, [more]);

  // One video is enough here, the first. All of them are under the title.
  const video = links.find(({ kind }) => kind === 'youtube');
  const [first, ...others] = links.filter((link) => link.kind !== 'youtube' || link === video);
  const shown = others.length > room ? others.slice(0, room - 1) : others;
  const hidden = others.slice(shown.length);

  return (
    <>
      {/* On a phone the text fades out before it passes below the links. */}
      <div
        aria-hidden='true'
        className={`pointer-none fixed inset-x-0 bottom-0 z-30 h-[calc(8.75rem+env(safe-area-inset-bottom))] bg-linear-to-t from-body-main from-25% to-transparent transition-opacity duration-500 md:hidden print:hidden ${
          there ? '' : 'opacity-0'
        }`}
      />
      <nav
        ref={bar}
        aria-label='Links of this project'
        inert={!there}
        onFocus={(event) => setHeld(event.target.matches(':focus-visible'))}
        onBlur={(event) => !bar.current.contains(event.relatedTarget) && setHeld(false)}
        className={`type-note text-shadow-none fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-30 [@media(max-height:30rem)]:right-4 [@media(max-height:30rem)]:left-auto [@media(max-height:30rem)]:translate-x-0 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-white/20 bg-[rgb(11_11_12/0.94)] p-1.5 text-white transition-[opacity,translate,visibility] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-all print:hidden ${
          there ? '' : 'invisible opacity-0 motion-safe:translate-y-[calc(100%+2rem)]'
        }`}
      >
        <p className='max-w-56 truncate pr-4 pl-4 max-lg:hidden xl:max-w-72'>{title}</p>
        <a
          href={first.url}
          target='_blank'
          rel='noopener noreferrer'
          className='flex h-11 min-w-0 items-center gap-2 rounded-full bg-white px-4.5 text-body-main transition-[scale,box-shadow] duration-300 hover:shadow-[0_0_0_3px_rgb(255_255_255/0.25)] active:scale-95'
        >
          <PlaceIcon kind={first.kind} />
          <span className='truncate'>{first.name}</span>
        </a>
        {shown.map(({ url, kind, short }) => (
          <a key={url} href={url} target='_blank' rel='noopener noreferrer' className={`${round} shrink-0 lg:shrink lg:px-3.5`}>
            <PlaceIcon kind={kind} className='max-lg:size-5' />
            <span className='max-w-40 truncate max-lg:sr-only'>{short}</span>
            <span className='lg:hidden'><Tip>{short}</Tip></span>
          </a>
        ))}
        {hidden.length > 0 && (
          <>
            <button
              type='button'
              aria-expanded={more}
              aria-controls={list}
              className={`${round} shrink-0 cursor-pointer`}
              onClick={() => setMore(!more)}
            >
              <FaEllipsis aria-hidden='true' className='size-5' />
              <span className='sr-only'>More links</span>
            </button>
            <ul
              id={list}
              hidden={!more}
              className='absolute right-0 bottom-full mb-2 min-w-52 rounded-3xl border border-white/20 bg-body-main p-1.5'
            >
              {hidden.map(({ url, kind, short }) => (
                <li key={url}>
                  <a
                    href={url}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='flex h-11 max-w-72 items-center gap-3 rounded-full px-4 transition-colors hover:bg-white/15'
                  >
                    <PlaceIcon kind={kind} />
                    <span className='truncate'>{short}</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </nav>
    </>
  );
};

ProjectBar.propTypes = {
  links: PropTypes.array.isRequired,
  title: PropTypes.string,
  from: PropTypes.object.isRequired,
  until: PropTypes.object.isRequired,
};

export default ProjectBar;
