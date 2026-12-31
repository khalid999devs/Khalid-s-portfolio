import { useEffect, useRef } from 'react';
import { CELLS, TONES } from './mark';

/** Comes apart into its squares and closes again. */
const scatter = (square, i) => {
  const turn = i * 2.4;
  const far = 1.6 + ((i * 7) % 5) * 0.7;
  return square.animate(
    [
      { transform: 'none', easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
      {
        transform: `translate(${Math.cos(turn) * far}px, ${Math.sin(turn) * far}px)`,
        offset: 0.4,
        easing: 'cubic-bezier(0.6, 0, 0.1, 1)',
      },
      { transform: 'none' },
    ],
    { duration: 760, delay: (i * 37) % 150 }
  );
};

/**
 * The KA mark. A square of the grid is 3 px. On a sharp screen one device pixel
 * of it is the gap, and between 1 and 2 pixels the letters are solid, see
 * boot/shell.css. The loading page draws the same mark in
 * this place.
 */
const Logo = () => {
  const mark = useRef(null);

  useEffect(() => {
    const link = mark.current.closest('a, button');
    if (!link) return undefined;
    let flights = [];
    const open = () => {
      if (flights.some(({ playState }) => playState === 'running')) return;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      flights = [...mark.current.children].map(scatter);
    };
    link.addEventListener('pointerenter', open);
    link.addEventListener('focus', open);
    return () => {
      link.removeEventListener('pointerenter', open);
      link.removeEventListener('focus', open);
    };
  }, []);

  return (
    <svg ref={mark} width='32' height='20' viewBox='0 0 32 20' className='logo' aria-hidden='true'>
      {CELLS.map(({ x, y, tone }) => (
        <rect key={`${x} ${y}`} x={x * 3} y={y * 3} width='2.5' height='2.5' fill={TONES[tone]} />
      ))}
    </svg>
  );
};

export default Logo;
