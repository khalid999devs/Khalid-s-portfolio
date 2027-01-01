import { useCallback, useSyncExternalStore } from 'react';

/** Whether the window fits a media query. Right from the first render, so nothing jumps. */
const useMedia = (query) => {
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

/** Whether the window is at least so many px wide. */
export const useWide = (px) => useMedia(`(min-width: ${px}px)`);

/** The same as the variant `duo` in index.css. */
export const useDuo = () =>
  useMedia('(min-width: 768px), (orientation: landscape) and (max-height: 520px) and (min-width: 521px)');
