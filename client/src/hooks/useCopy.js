import { useEffect, useState } from 'react';

/** `copy(text)` and what to say for a moment after it, `done` or that it failed. */
export const useCopy = (done) => {
  const [said, setSaid] = useState('');

  useEffect(() => {
    if (!said) return undefined;
    const timer = setTimeout(() => setSaid(''), 2500);
    return () => clearTimeout(timer);
  }, [said]);

  // The browser inside another app may have no clipboard at all.
  const copy = (text) =>
    Promise.resolve(navigator.clipboard?.writeText(text) ?? Promise.reject()).then(
      () => setSaid(done),
      () => setSaid('It didn’t work')
    );
  return [said, copy];
};
