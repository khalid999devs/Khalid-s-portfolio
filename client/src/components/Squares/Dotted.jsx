import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { CALM, levelNow, LIGHT } from '../../animations/level';
import { createLetters } from './letters';

const FONT = { style: 'italic', family: "'Roxborough CF'" };

/** Big letters made of the same fine dots as the rest of the site. Only to look at. */
const Dotted = ({ children, className = '' }) => {
  const canvas = useRef(null);

  useEffect(() => {
    let stop = () => {};
    let gone = false;
    // The dots take their places from the letters, so the font has to be here.
    document.fonts.load(`${FONT.style} 100px ${FONT.family}`, children).catch(() => {}).then(() => {
      if (gone || !canvas.current?.getContext('2d')) return;
      stop = createLetters(canvas.current, children, FONT, {
        still: levelNow() === CALM || matchMedia('(prefers-reduced-motion: reduce)').matches,
        most: levelNow() > LIGHT ? 12000 : 5000,
      });
    });
    return () => {
      gone = true;
      stop();
    };
  }, [children]);

  return <canvas ref={canvas} aria-hidden='true' className={`block touch-pan-y pointer-all ${className}`} />;
};

Dotted.propTypes = {
  children: PropTypes.string.isRequired,
  className: PropTypes.string,
};

export default Dotted;
