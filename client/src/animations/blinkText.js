const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

const anyLetter = () => LETTERS[Math.floor(Math.random() * LETTERS.length)];

const part = (style) => Object.assign(document.createElement('span'), { style });

/**
 * Types a text letter by letter. Each one arrives as two wrong letters before
 * it settles. The rest waits unseen in its place, so nothing moves, and what
 * has settled is one text, so its letters keep their pairs. Returns the
 * function that puts the plain text back.
 */
export const blinkText = (element, { delay = 0, step = 90 } = {}) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const text = element.textContent;
  const done = part('');
  const wrong = part('position: absolute');
  const rest = part('opacity: 0');
  rest.textContent = text;
  element.replaceChildren(done, wrong, rest);

  const plain = () => (element.textContent = text);
  const timers = [...text].flatMap((letter, index) => {
    const start = delay + index * step;
    const guess = () => (wrong.textContent = letter === ' ' ? '' : anyLetter());
    const arrive = () => {
      done.textContent = text.slice(0, index);
      rest.textContent = text.slice(index);
      wrong.animate([{ opacity: 0 }, { opacity: 1 }], step / 2);
      guess();
    };
    return [setTimeout(arrive, start), setTimeout(guess, start + step / 2)];
  });
  timers.push(setTimeout(plain, delay + text.length * step));

  return () => {
    timers.forEach(clearTimeout);
    plain();
  };
};
