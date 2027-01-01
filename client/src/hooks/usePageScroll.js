import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useLenis } from 'lenis/react';

const placeOf = (key) => `scroll:${window.location.pathname}:${key}`;

// The first entry of every visit has the same key, so an address that was
// just opened must not get the place of the visit before.
let moved = false;
const isNew = (key) =>
  key === 'default' && !moved && performance.getEntriesByType('navigation')[0]?.type === 'navigate';

const read = (key) => {
  if (isNew(key)) return 0;
  try {
    return Number(sessionStorage.getItem(placeOf(key))) || 0;
  } catch {
    return 0;
  }
};

const write = (key) => {
  try {
    sessionStorage.setItem(placeOf(key), String(Math.round(window.scrollY)));
  } catch {
    // Without storage a page starts at its top.
  }
};

const jump = (lenis, top) => {
  // It still knows the height of the page before and would stop there.
  lenis?.resize();
  if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo({ top, behavior: 'instant' });
};

/** The innermost part in the middle of the screen, and how much of it has passed. */
const readingAt = () => {
  if (window.scrollY < window.innerHeight / 4) return null;
  const middle = window.innerHeight / 2;
  let reading = null;
  document.querySelectorAll('section, article, .story-step').forEach((part) => {
    const { top, height } = part.getBoundingClientRect();
    if (height && top <= middle && top + height > middle) reading = { part, share: (middle - top) / height };
  });
  return reading;
};

// The page the visit began with keeps its focus where the browser put it.
let opened = null;

/**
 * A new page starts at its top, and the back button returns to where the
 * reader was. The title gets the focus, so a screen reader says where the
 * visitor is and Tab goes on from there. `ready` says that the page has its
 * full height.
 */
export const usePageScroll = (ready = true) => {
  const { pathname, key, hash } = useLocation();
  const type = useNavigationType();
  const lenis = useLenis();
  // An outgoing page renders again with the next address, so these are kept.
  const [start] = useState(() => ({ pathname, back: type === 'POP' ? read(key) : 0, hash, inside: type === 'PUSH' }));
  const latest = useRef(key);
  const done = useRef(false);

  useEffect(() => {
    if (key !== 'default') moved = true;
    if (pathname !== start.pathname) return;
    // A filter gives the entry a new key without any scrolling.
    if (latest.current !== key) write(key);
    latest.current = key;
  }, [pathname, key, start]);

  useEffect(() => {
    // Belongs to this entry of the history only.
    window.history.scrollRestoration = 'manual';
    let timer = 0;
    let settled = 0;
    let width = window.innerWidth;
    let reading = null;
    const save = () => {
      timer = 0;
      if (window.location.pathname !== start.pathname) return;
      reading = readingAt();
      write(latest.current);
    };
    const onScroll = () => {
      if (!timer && !settled) timer = setTimeout(save, 120);
    };
    // A turned phone keeps the part that was being read. The bars of a browser
    // only change the height, and nothing moves for them.
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      clearTimeout(timer);
      clearTimeout(settled);
      timer = 0;
      settled = setTimeout(() => {
        settled = 0;
        save();
      }, 500);
      requestAnimationFrame(() => {
        if (!reading?.part.isConnected) return;
        const { top, height } = reading.part.getBoundingClientRect();
        jump(lenis, window.scrollY + top + height * reading.share - window.innerHeight / 2);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      clearTimeout(settled);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [start, lenis]);

  useEffect(() => {
    if (done.current) return;
    if (start.back && !ready) return;
    done.current = true;
    // An address like /#jump opens at that part of the page.
    const part = !start.back && /^#[a-z]+$/.test(start.hash) && document.getElementById(start.hash.slice(1));
    // A heading keeps room for the header above it.
    const above = part ? parseFloat(getComputedStyle(part).scrollMarginTop) || 0 : 0;
    const go = () => jump(lenis, part ? part.getBoundingClientRect().top + window.scrollY - above : start.back);
    go();

    // Late fonts change the height once more. A sent drawing or code leads
    // elsewhere, and so does a reader who already moved.
    if (!part && (!start.back || start.hash.includes('='))) return;
    let taken = false;
    const take = () => {
      taken = true;
    };
    const signs = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    signs.forEach((name) => window.addEventListener(name, take, { once: true, passive: true }));
    document.fonts.ready.then(() => {
      signs.forEach((name) => window.removeEventListener(name, take));
      if (!taken && window.location.pathname === start.pathname) go();
    });
  }, [ready, start, lenis]);

  // A page that still loads may have no title yet.
  const greeted = useRef(false);
  const held = useRef(undefined);
  useEffect(() => {
    if (greeted.current) return;
    opened ??= start;
    if (held.current === undefined) held.current = document.activeElement;
    const title = document.querySelector('h1');
    if (!title && !ready) return;
    greeted.current = true;
    const first = opened === start && !start.inside;
    if (!title || first || start.hash || document.activeElement !== held.current) return;
    title.tabIndex = -1;
    const greet = () => title.focus({ preventScroll: true });
    // Nothing behind an open menu takes the focus, so it waits for that.
    const menu = document.querySelector('dialog:is([open], :popover-open)');
    if (menu) menu.addEventListener('close', greet, { once: true });
    else greet();
  }, [ready, start]);
};
