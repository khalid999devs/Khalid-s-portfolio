import { useLayoutEffect } from 'react';

const GAP = 6;
const EDGE = 8;

/**
 * Keeps a menu next to `anchor()`, a rectangle on the screen: below it, or above
 * when there is more room. The keyboard of a phone counts as the end of the screen.
 */
export const useMenuPlace = (ref, anchor) => {
  useLayoutEffect(() => {
    const menu = ref.current;
    const view = window.visualViewport;
    const place = () => {
      const box = anchor();
      if (!menu || !box) return;
      const top = view.offsetTop + EDGE;
      const bottom = view.offsetTop + view.height - EDGE;
      const below = bottom - box.bottom - GAP;
      const above = box.top - GAP - top;
      const height = Math.min(menu.scrollHeight + 2, 360);
      const goesUp = below < height && above > below;
      const room = Math.min(height, Math.max(goesUp ? above : below, 120));
      const left = Math.min(Math.max(EDGE, box.left), window.innerWidth - menu.offsetWidth - EDGE);
      Object.assign(menu.style, {
        left: `${left}px`,
        top: `${goesUp ? box.top - GAP - room : Math.min(box.bottom + GAP, bottom - room)}px`,
        maxHeight: `${room}px`,
      });
    };
    place();
    window.addEventListener('scroll', place, true);
    view.addEventListener('resize', place);
    view.addEventListener('scroll', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      view.removeEventListener('resize', place);
      view.removeEventListener('scroll', place);
    };
  });
};
