import { PATHS } from '../immersive/passage/places';
import { CALM, levelNow, LIGHT, onLevel, setLevel } from './level';

// One galaxy for the whole visit. It forms while the site loads, stands
// between two pages and is the map in the menu. boot/galaxy.js starts it before
// any bundle has arrived. The veil is a plain CSS animation and the stars are
// drawn by a worker, so both keep going while a page is being built. Without
// WebGL 2 and on a calm device the veil is there alone.

const FORM_MS = 1000; // as in boot/galaxy.js
const LEAVE_MS = 620;
const ARRIVE_MS = 900;
const BACK_MS = 600; // from the menu's view to the one of the home page
const LONGEST_MS = 2500; // for a page that is slow to draw
const LATE_MS = 600; // for stars that start late
const SLOW_PACE_MS = 40; // of a frame while the stars come in

const calm = () => levelNow() === CALM;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
// Two frames, so the page has been painted once.
const painted = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

// Set by boot/galaxy.js. It has `at` when the loading page shows the galaxy.
const boot = globalThis.__galaxy;
const listeners = new Set();

let box = null;
let veil = null;
let send = null;
let covered = Boolean(boot?.at);
let menu = false;
let held = null;
let hiding = 0;
let closing = null; // the veil on its way down

let stands = () => {};
/**
 * The first galaxy has come together and hardly moves. A page waits for that
 * with its first picture: the graphics card builds its program then, and the
 * browser stands still for so long.
 */
export const formed = boot?.at
  ? new Promise((done) => {
      stands = done;
      setTimeout(done, boot.at + FORM_MS + LATE_MS - performance.now());
    })
  : Promise.resolve();

/** The stars stand, and what a frame took. Only a hint, so nothing is kept for the next visit. */
const onPace = (ms) => {
  stands();
  if (ms > SLOW_PACE_MS && levelNow() > LIGHT) setLevel(LIGHT);
};

/** The same drawing code without a worker. */
const flyHere = async (waiting) => {
  const canvas = document.createElement('canvas');
  box.lastElementChild.replaceWith(canvas);
  const { createFlight } = await import('../immersive/passage/flight');
  if (calm()) return;
  const flight = createFlight(canvas, performance.timeOrigin, onPace);
  if (!flight) stands();
  send = (name, ...values) => flight?.[name](...values);
  waiting.forEach((message) => send(...message));
};

const connect = (worker, works) => {
  // What a second try has to be told again.
  const waiting = covered ? [['size', boot.size(box)], ['gather', FORM_MS]] : [];
  let sure = works;
  const alone = () => {
    worker?.terminate();
    send = (...message) => waiting.push(message);
    flyHere(waiting).catch((error) => {
      console.error(error);
      send = () => {};
    });
  };
  if (!worker || works === false) {
    alone();
    return;
  }
  send = (...message) => {
    if (!sure) waiting.push(message);
    worker.postMessage(message);
  };
  if (boot.pace !== undefined) onPace(boot.pace);
  worker.onmessage = ({ data }) => {
    if (typeof data === 'number') {
      onPace(data);
      return;
    }
    sure = data;
    if (!data) alone();
  };
  worker.onerror = ({ message }) => {
    console.error('passage:', message);
    if (!sure) alone();
    else send = () => {};
  };
};

const start = () => {
  const canvas = box.lastElementChild;
  if (!globalThis.Worker || !canvas.transferControlToOffscreen) return connect(null);
  const worker = new Worker(new URL('../immersive/passage/flight.worker.js', import.meta.url), { type: 'module' });
  const drawing = canvas.transferControlToOffscreen();
  worker.postMessage(['start', drawing, performance.timeOrigin], [drawing]);
  return connect(worker);
};

/** Takes over from the loading page, or gets everything ready before the first click. */
export const warmPassage = () => {
  if (box) return;
  box = document.getElementById('passage');
  veil = box.firstElementChild;
  if (calm() || still()) send = () => {};
  else if (boot?.worker) connect(boot.worker, boot.works);
  else start();
  // Too slow after all: from now on the veil is alone.
  onLevel(() => {
    if (!calm()) return;
    send('settle', 1);
    send = () => {};
  });
  addEventListener('resize', () => box.style.visibility === 'visible' && send('size', boot.size(box)));
};

const veilTo = (opacity, duration, delay = 0) => {
  const from = getComputedStyle(veil).opacity;
  veil.getAnimations().forEach((animation) => animation.cancel());
  veil.style.opacity = opacity;
  return veil.animate([{ opacity: from }, { opacity }], {
    duration,
    delay,
    easing: opacity ? 'cubic-bezier(0.4, 0, 0.3, 1)' : 'cubic-bezier(0.3, 0, 0.6, 1)',
    fill: 'backwards',
  }).finished;
};

const tell = (now) => {
  covered = now;
  listeners.forEach((listener) => listener(now));
};

const cover = (duration) => {
  clearTimeout(hiding);
  warmPassage();
  box.style.visibility = 'visible';
  send('size', boot.size(box));
  send('gather', duration);
  closing = veilTo(1, duration * 0.85).then(() => tell(true));
  return closing;
};

const uncover = (duration, delay, whole) => {
  tell(false);
  menu = false;
  veilTo(0, duration, delay).catch(() => {});
  hiding = setTimeout(() => (box.style.visibility = 'hidden'), whole);
};

/** Resolves when nothing of the old page can be seen any more. */
export const leave = () => (covered || still() ? Promise.resolve() : cover(calm() ? LEAVE_MS / 2 : LEAVE_MS));

/** A page that draws its own first picture tells when it is there. */
export const holdUntil = (promise) => {
  held = promise;
};

/** The new page stands behind the galaxy. The home page begins with one of its own. */
export const arrive = async (home) => {
  // Who turns back halfway still gets the veil, so it has to be lifted.
  await closing?.catch(() => {});
  if (!covered) return;
  warmPassage();
  const drawn = held;
  held = null;
  await painted();
  if (drawn) await Promise.race([drawn, wait(LONGEST_MS)]);
  if (boot?.at && !calm()) await Promise.all([formed, wait(boot.at + FORM_MS - performance.now())]);
  if (!covered) return;
  if (home) {
    const back = menu ? BACK_MS : 0;
    send('settle', back);
    uncover(360, back + 40, back + 700);
  } else {
    send('through', ARRIVE_MS);
    uncover(ARRIVE_MS * 0.5, ARRIVE_MS * 0.22, ARRIVE_MS + 80);
  }
};

/** The menu is a map of the same galaxy. */
export const openMap = () => {
  if (still()) return;
  menu = true;
  cover(LEAVE_MS).catch(() => {});
  send('map', true, LEAVE_MS * 1.4);
};

export const closeMap = () => {
  if (!menu) return;
  send('map', false, ARRIVE_MS);
  send('through', ARRIVE_MS);
  uncover(ARRIVE_MS * 0.5, ARRIVE_MS * 0.1, ARRIVE_MS + 80);
};

/** Turns the map to the star of a page. `from` is where its name ends on the screen. */
export const pointAt = (path, from) => send?.('point', PATHS.indexOf(path), from);

export const isCovered = () => covered;

/** Told when a page can't be seen and when it can again. */
export const onCovered = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
