import { useLenis } from 'lenis/react';
import { isStill } from '../../utils/motion';

const ROOM_ABOVE = 104; // the scroll margin of a heading, see blog.css

/** Leads a link to another part of the open post. */
export const useGoToPart = () => {
  const lenis = useLenis();

  return (event, id) => {
    const target = document.getElementById(id);
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    // The entry of the router stays as it is, only the address says more.
    window.history.replaceState(window.history.state, '', `#${id}`);
    // A fold-out may have changed the height of the page.
    lenis?.resize();
    // As a number: given the element, Lenis counts from a place it may have left.
    if (lenis) lenis.scrollTo(target.getBoundingClientRect().top + window.scrollY - ROOM_ABOVE, { immediate: isStill() });
    else target.scrollIntoView();
    target.focus({ preventScroll: true });
  };
};
