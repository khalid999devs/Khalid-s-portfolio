// How the connection of the visitor is doing: 'offline', 'slow' or ''. It is
// slow when something they look at has not come for a while.

export const LATE_MS = 5000;

const late = new Set();
const listeners = new Set();
const tell = () => listeners.forEach((listener) => listener());

/** Something on screen is on its way. Call what it gives back when it came, or is not looked at any more. */
export const waitFor = () => {
  const key = {};
  const timer = setTimeout(() => {
    late.add(key);
    tell();
  }, LATE_MS);
  return () => {
    clearTimeout(timer);
    if (late.delete(key)) tell();
  };
};

export const isOffline = () => navigator.onLine === false;

/** Done at once, or when the internet is back. */
export const backOnline = () =>
  isOffline() ? new Promise((done) => addEventListener('online', () => done(), { once: true })) : Promise.resolve();

export const connection = () => {
  if (isOffline()) return 'offline';
  return late.size ? 'slow' : '';
};

export const onConnection = (listener) => {
  listeners.add(listener);
  ['online', 'offline'].forEach((type) => addEventListener(type, listener));
  return () => {
    listeners.delete(listener);
    ['online', 'offline'].forEach((type) => removeEventListener(type, listener));
  };
};
