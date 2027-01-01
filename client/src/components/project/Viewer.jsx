import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useLenis } from 'lenis/react';
import { reqFileWrapper } from '../../axios/requests';
import { openModal } from '../../utils/modal';
import { glide, isStill } from '../../utils/motion';
import { pictureProps } from '../../utils/pictures';
import { useCame } from '../../hooks/useCame';
import Forming from '../Squares/Forming';

const OPEN = { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

const button =
  'grid size-12 cursor-pointer place-items-center border border-white/25 transition-colors hover:bg-white hover:text-body-main aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:bg-transparent aria-disabled:hover:text-white';

const Arrow = ({ back = false }) => (
  <svg viewBox='0 0 9 9' aria-hidden='true' className={`size-4.5 ${back ? '-scale-x-100' : ''}`} fill='currentColor'>
    {[[0, 4], [2, 4], [4, 4], [6, 4], [8, 4], [6, 2], [4, 0], [6, 6], [4, 8]].map(([x, y]) => (
      <rect key={`${x}-${y}`} x={x} y={y} width='1' height='1' />
    ))}
  </svg>
);
Arrow.propTypes = { back: PropTypes.bool };

/** The small copy that the page shows already, so the large one has something to stand on. */
const smallOf = (url) => {
  const { src } = pictureProps(url);
  return [...document.images].find((image) => image.getAttribute('src') === src && image.naturalWidth)?.currentSrc;
};

const Slide = ({ slide, near, alt }) => {
  const image = useRef(null);
  const came = useCame(image);
  const [small] = useState(() => smallOf(slide.url));
  const [width, height] = [slide.width || 4, slide.height || 3];
  return (
    <>
      <span className='viewer-place' style={{ '--ratio': width / height, '--most': slide.width ? `${slide.width}px` : '100%' }}>
        <Forming on={near && !came && !small} />
      </span>
      <img
        ref={image}
        {...(near ? pictureProps(slide.url, '96vw', slide.width) : { src: undefined })}
        width={width}
        height={height}
        decoding='async'
        alt={alt}
        className='relative'
        style={{ aspectRatio: `${width} / ${height}`, background: small && !came ? `url("${small}") center / cover` : undefined }}
      />
    </>
  );
};
Slide.propTypes = { slide: PropTypes.object.isRequired, near: PropTypes.bool.isRequired, alt: PropTypes.string.isRequired };

/** The pictures over the whole screen, one at a time. A finger, the arrows and the keys move on. */
const Viewer = ({ slides, title, at, opener, onClosed }) => {
  const dialog = useRef(null);
  const row = useRef(null);
  const [now, setNow] = useState(at);
  const lenis = useLenis();
  const escape = useEffectEvent(onClosed);

  useLayoutEffect(() => {
    const element = dialog.current;
    const root = document.documentElement;
    const shut = openModal(element, () => escape());
    root.style.overflow = 'hidden';
    row.current.scrollLeft = at * row.current.clientWidth;

    // The picture grows out of the place where it was pressed.
    const image = row.current.children[at].querySelector('img');
    const [from, to] = [opener.getBoundingClientRect(), image.getBoundingClientRect()];
    if (!isStill() && to.width) {
      const [x, y] = [from.left + from.width / 2 - to.left - to.width / 2, from.top + from.height / 2 - to.top - to.height / 2];
      image.animate([{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` }, { transform: 'none' }], OPEN);
    }
    return () => {
      root.style.overflow = '';
      shut();
      opener.focus({ preventScroll: true });
    };
  }, [at, opener]);

  useEffect(() => {
    lenis?.stop();
    window.addEventListener('popstate', onClosed);
    return () => {
      window.removeEventListener('popstate', onClosed);
      lenis?.start();
    };
  }, [lenis, onClosed]);

  // Two quick presses move two pictures on, also while the row still moves.
  const aim = useRef(at);
  const rest = useRef(0);
  const go = useCallback(
    (way) => {
      const element = row.current;
      const to = Math.min(slides.length - 1, Math.max(0, aim.current + way));
      aim.current = to;
      clearTimeout(rest.current);
      element.scrollTo({ left: to * element.clientWidth, behavior: glide() });
    },
    [slides.length]
  );

  // A turned phone keeps its picture.
  const shown = useRef(at);
  useEffect(() => {
    const element = row.current;
    const watch = new ResizeObserver(() => {
      element.scrollLeft = shown.current * element.clientWidth;
    });
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  const onScroll = () => {
    const { scrollLeft, clientWidth } = row.current;
    const next = Math.round(scrollLeft / clientWidth);
    shown.current = next;
    setNow(next);
    clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      aim.current = shown.current;
    }, 160);
  };

  // On the window, since a click beside the buttons takes the focus away.
  useEffect(() => {
    const onKey = (event) => {
      const way = { ArrowLeft: -1, ArrowRight: 1, Home: -slides.length, End: slides.length }[event.key];
      if (!way) return;
      event.preventDefault();
      go(way);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, slides.length]);

  return (
    <dialog
      ref={dialog}
      aria-label={`Pictures of ${title}`}
      data-lenis-prevent
      className='viewer'
    >
      <ul ref={row} tabIndex={-1} className='viewer-row outline-none' onScroll={onScroll}>
        {slides.map((slide, i) => (
          <li key={slide.id ?? i} onClick={(event) => event.target === event.currentTarget && onClosed()}>
            <Slide slide={slide} near={Math.abs(i - now) < 2} alt={slide.alt || `${title}, picture ${i + 1}`} />
          </li>
        ))}
      </ul>
      <div className='flex h-20 items-center justify-between gap-4 story-frame'>
        <p className='type-code text-onPrimary-main' aria-live='polite'>
          <span className='sr-only'>Picture </span>
          {now + 1} / {slides.length}
        </p>
        <div className='flex items-center gap-2'>
          <a
            href={reqFileWrapper(slides[now].url)}
            target='_blank'
            rel='noopener noreferrer'
            className='type-note mr-4 story-link max-sm:hidden'
          >
            Full size
          </a>
          <button type='button' aria-label='Previous picture' aria-disabled={now === 0} className={button} onClick={() => go(-1)}>
            <Arrow back />
          </button>
          <button type='button' aria-label='Next picture' aria-disabled={now === slides.length - 1} className={button} onClick={() => go(1)}>
            <Arrow />
          </button>
          <button type='button' className='type-note ml-4 cursor-pointer py-3 story-link' onClick={onClosed}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
};

Viewer.propTypes = {
  slides: PropTypes.array.isRequired,
  title: PropTypes.string,
  at: PropTypes.number.isRequired,
  opener: PropTypes.object.isRequired,
  onClosed: PropTypes.func.isRequired,
};

export default Viewer;
