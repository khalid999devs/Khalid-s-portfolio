import { useCallback, useSyncExternalStore } from 'react';

/** Whether the window is at least so many px wide. Right from the first render, so nothing jumps. */
export const useWide = (px) => {
  const query = `(min-width: ${px}px)`;
  const subscribe = useCallback(
    (onChange) => {
      const list = matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query]
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
};
