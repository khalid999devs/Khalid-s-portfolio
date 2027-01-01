import { useEffect, useRef } from 'react';
import { ReactLenis, useLenis } from 'lenis/react';
import PropTypes from 'prop-types';
import { levelNow, LIGHT, onLevel } from './level';

const smooths = () => levelNow() > LIGHT && !matchMedia('(prefers-reduced-motion: reduce)').matches;

const FRAME_MS = 1000 / 60;
const TOUCHES = { touchstart: 'onTouchStart', touchmove: 'onTouchMove', touchend: 'onTouchEnd' };

/** Lets a finger scroll without asking the page first, however busy that is. It only wants to know of it. */
const freeTouch = ({ virtualScroll }) =>
  Object.entries(TOUCHES).forEach(([type, name]) => {
    const listener = virtualScroll?.[name];
    if (!listener) return;
    window.removeEventListener(type, listener);
    window.addEventListener(type, listener, { passive: true });
  });

/** Frames only while the page scrolls. Its own loop would never let the device rest. */
const runOnDemand = (lenis) => {
  let request = 0;
  const { scrollTo } = lenis;
  const frame = (now) => {
    lenis.raf(now);
    request = lenis.isScrolling === 'smooth' ? requestAnimationFrame(frame) : 0;
  };
  lenis.scrollTo = (...all) => {
    scrollTo.apply(lenis, all);
    if (request) return;
    lenis.time = performance.now() - FRAME_MS; // so the first frame already moves
    request = requestAnimationFrame(frame);
  };
  return () => {
    cancelAnimationFrame(request);
    lenis.scrollTo = scrollTo;
  };
};

const Quiet = () => {
  const lenis = useLenis();
  useEffect(() => {
    if (!lenis) return undefined;
    freeTouch(lenis);
    return runOnDemand(lenis);
  }, [lenis]);
  return null;
};

/** Smooths the mouse wheel. A slow device scrolls better without help. */
export const SmoothScroll = ({ children }) => {
  const scroller = useRef(null);
  // The one that runs is changed. A new one would stop the page in the middle of a scroll.
  useEffect(
    () =>
      onLevel(() => {
        const { lenis } = scroller.current ?? {};
        if (lenis) lenis.options.smoothWheel = smooths();
      }),
    []
  );

  return (
    <ReactLenis
      ref={scroller}
      root
      options={{
        duration: 1.5,
        // Phones have their own momentum, and smoothing it again feels heavy.
        syncTouch: false,
        smoothWheel: smooths(),
        autoRaf: false,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      }}
    >
      <Quiet />
      {children}
    </ReactLenis>
  );
};

SmoothScroll.propTypes = {
  children: PropTypes.node.isRequired,
};
