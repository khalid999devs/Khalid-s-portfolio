import { ReactLenis } from 'lenis/react';
import PropTypes from 'prop-types';
import { LIGHT } from './level';
import { useLevel } from '../hooks/useLevel';

/** Smooths the mouse wheel. A slow device scrolls better without help. */
export const SmoothScroll = ({ children }) => {
  const smooth = useLevel() > LIGHT;
  return (
    <ReactLenis
      root
      options={{
        lerp: 0.1,
        duration: 1.5,
        // Phones have their own momentum, and smoothing it again feels heavy.
        syncTouch: false,
        smoothWheel: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches,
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
