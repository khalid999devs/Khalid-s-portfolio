import { isOffline } from './connection.js';

// Soon at first, then every so often.
export const AGAIN_MS = [1500, 4000, 9000];
export const LATER_MS = 15000;

/**
 * For something that did not load. After every `failed()` it runs `again`, and at
 * once when the internet is back. `onTired` hears when the first tries are over.
 */
export const createRetry = (again, onTired) => {
  let tries = 0;
  let timer = 0;
  const stop = () => {
    clearTimeout(timer);
    removeEventListener('online', run);
  };
  const run = () => {
    stop();
    again();
  };
  return {
    failed() {
      stop();
      addEventListener('online', run);
      if (isOffline()) return;
      timer = setTimeout(run, AGAIN_MS[tries] ?? LATER_MS);
      if (tries === AGAIN_MS.length) onTired?.();
      tries += 1;
    },
    stop,
  };
};
