import { useEffect, useRef } from 'react';
import { levelNow, LIGHT } from './level';

const CELL = 50;
const POOL = 64;
const LIT_MS = 1100;
const LIT = [
  { opacity: 0 },
  { opacity: 1, offset: 0.27 },
  { opacity: 1, offset: 0.63 },
  { opacity: 0 },
];
const TAKEN = 'a, button, input, label, img, p, h1, h2, h3, li, [role=slider], [role=dialog]';

/** Squares of an invisible grid light up behind the mouse and fade again. */
const MouseMoveEffect = () => {
  const box = useRef(null);

  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const cells = [...box.current.children];
    const lit = cells.map(() => ({ place: '', until: 0 }));
    let next = 0;
    let last = '';

    // A square that is still lit is left alone, or it would go out in one frame.
    const light = (x, y, spare = 0) => {
      const now = performance.now();
      const place = `${x} ${y}`;
      if (lit[(next + spare) % POOL].until > now) return;
      if (lit.some((one) => one.place === place && one.until > now)) return;
      lit[next] = { place, until: now + LIT_MS };
      const cell = cells[next];
      next = (next + 1) % POOL;
      cell.style.translate = `${x * CELL}px ${y * CELL}px`;
      cell.animate(LIT, { duration: LIT_MS, easing: 'ease' });
    };
    const onMove = (event) => {
      if (event.pointerType !== 'mouse' || still.matches || levelNow() <= LIGHT || event.target.closest?.(TAKEN)) return;
      const x = Math.floor(event.clientX / CELL);
      const y = Math.floor(event.clientY / CELL);
      if (last === `${x} ${y}`) return;
      last = `${x} ${y}`;
      light(x, y);
      // One of the eight around it goes along.
      const way = Math.floor(Math.random() * 8);
      const [dx, dy] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]][way];
      light(x + dx, y + dy, 24);
    };
    addEventListener('pointermove', onMove, { passive: true });
    return () => removeEventListener('pointermove', onMove);
  }, []);

  return (
    <div ref={box} aria-hidden='true' className='pointer-events-none fixed inset-0 -z-1 overflow-hidden'>
      {Array.from({ length: POOL }, (_, i) => (
        <div key={i} className='absolute top-0 left-0 size-[50px] border border-white/30 opacity-0' />
      ))}
    </div>
  );
};

export default MouseMoveEffect;
