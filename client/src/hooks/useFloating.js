import { useCallback, useEffect, useRef, useState } from 'react';
import { createFloating } from '../animations/floating';

const GAP = 88; // between the mouse and the picture
const EDGE = 12; // between the row and the picture
const BAR = 84; // the height of the header
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A picture that floats above a list and follows the mouse. `at` is the row it
 * belongs to and stays while the picture fades. With the keyboard it stands at
 * the right of the row. The styles are `.floats` and `.floats-picture`.
 */
export const useFloating = () => {
  const box = useRef(null);
  const picture = useRef(null);
  const motion = useRef(null);
  const side = useRef('right');
  const mouse = useRef(null);
  const row = useRef(null);
  const [at, setAt] = useState(null);
  const [on, setOn] = useState(false);

  /** Puts the picture beside `x` on the screen, inside the list, and above or below the row, so its words stay free. */
  const place = useCallback((x, follows) => {
    if (!picture.current) return;
    motion.current ??= createFloating(picture.current);
    const outer = box.current.getBoundingClientRect();
    const wide = picture.current.offsetWidth;
    const half = picture.current.offsetHeight / 2;
    const line = row.current.getBoundingClientRect();
    const above = line.top - BAR;
    const below = innerHeight - line.bottom;
    const over = above > 2 * half + EDGE || above > below;
    const right = x - outer.left + GAP;
    const left = right - 2 * GAP - wide;
    // It changes sides only when there is no room left on its own.
    if (side.current === 'right' ? right + wide > outer.width : left < 0) {
      side.current = side.current === 'right' ? 'left' : 'right';
    }
    motion.current[follows && !still() ? 'to' : 'jump'](
      clamp(side.current === 'right' ? right : left, 0, outer.width - wide),
      (over ? line.top - EDGE - half : line.bottom + EDGE + half) - outer.top
    );
  }, []);

  // The list moves under a mouse that rests. The picture stays with the mouse.
  useEffect(() => {
    if (!on) return undefined;
    const onScroll = () => mouse.current !== null && place(mouse.current, true);
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [on, place]);
  useEffect(() => () => motion.current?.stop(), []);

  const onPointerMove = (event) => {
    if (event.pointerType !== 'mouse' || !row.current) return;
    mouse.current = event.clientX;
    place(mouse.current, on);
  };
  const hide = () => setOn(false);

  /** What a row needs. `onPoint` runs when the mouse comes to it. */
  const rowProps = (key, onPoint) => ({
    onPointerEnter: (event) => {
      if (event.pointerType !== 'mouse') return;
      row.current = event.currentTarget;
      onPointerMove(event);
      setAt(key);
      setOn(true);
      onPoint?.();
    },
    onFocus: (event) => {
      if (!event.currentTarget.matches(':focus-visible')) return;
      row.current = event.currentTarget;
      mouse.current = null;
      side.current = 'right';
      place(row.current.getBoundingClientRect().right - GAP - (picture.current?.offsetWidth || 0), false);
      setAt(key);
      setOn(true);
    },
    onBlur: hide,
  });

  return { box, picture, at, on, rowProps, listProps: { 'data-on': on || undefined, onPointerMove, onPointerLeave: hide } };
};
