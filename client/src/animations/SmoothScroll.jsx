import { useEffect, useRef } from 'react';
import { ReactLenis } from 'lenis/react';
import PropTypes from 'prop-types';
import { levelNow, LIGHT, onLevel } from './level';

const smooths = () => levelNow() > LIGHT && !matchMedia('(prefers-reduced-motion: reduce)').matches;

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
        lerp: 0.1,
        duration: 1.5,
        // Phones have their own momentum, and smoothing it again feels heavy.
        syncTouch: false,
        smoothWheel: smooths(),
        autoRaf: true,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      }}
    >
      {children}
    </ReactLenis>
  );
};

SmoothScroll.propTypes = {
  children: PropTypes.node.isRequired,
};
