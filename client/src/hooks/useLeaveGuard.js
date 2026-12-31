import { useCallback, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';

const ASK = 'You have unsaved changes on this page. Leave without saving them?';

/**
 * Asks before a page with unsaved work is left: by a link, the back button, a
 * reload or a closed tab. Returns `hold(name, unsaved)`, which each part of the
 * page calls with its own name.
 */
export const useLeaveGuard = () => {
  const held = useRef(new Set());

  const hold = useCallback((name, unsaved) => {
    if (unsaved) held.current.add(name);
    else held.current.delete(name);
  }, []);

  useEffect(() => {
    const onUnload = (event) => {
      if (held.current.size) event.preventDefault();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, []);

  const blocker = useBlocker(
    useCallback(
      ({ currentLocation: from, nextLocation: to }) =>
        held.current.size > 0 && from.pathname + from.search !== to.pathname + to.search,
      []
    )
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm(ASK)) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  return hold;
};

/** Holds the page while `unsaved`, and lets go when this part of it is gone. */
export const useHold = (hold, name, unsaved) => {
  useEffect(() => {
    hold(name, unsaved);
    return () => hold(name, false);
  }, [hold, name, unsaved]);
};
