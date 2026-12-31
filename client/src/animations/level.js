// How much this device gets to animate. One level for the whole site:
//
//   FULL    everything
//   MEDIUM  the same with fewer pixels
//   LIGHT   few pixels and stars, the browser scrolls on its own, pictures fade in
//   CALM    no engine and no galaxy, the page is its words, pictures and buttons
//
// It begins as a guess. The engine then measures its frames and corrects it in
// both directions, and the next visit starts where this one ended.

export const CALM = 0;
export const LIGHT = 1;
export const MEDIUM = 2;
export const FULL = 3;

const NONE = 4; // no level is known to be too much

/**
 * Safari and Firefox don't tell the memory, and an iPhone says it has 4 cores
 * or fewer whatever is inside. There the screen has to answer.
 *
 * vite.config.js copies this function and the next one into index.html, where
 * the loading galaxy asks first. So they are plain and use nothing from here.
 */
export function guessLevel(d) {
  if (d.saves) return 1;
  if (d.memory && d.memory <= 0.5) return 0;
  if (d.memory) {
    if (d.touch) return d.cores <= 4 || d.memory <= 2 ? 1 : d.cores < 8 || d.memory < 6 ? 2 : 3;
    return d.cores <= 2 || d.memory <= 2 ? 1 : d.cores <= 4 ? 2 : 3;
  }
  if (d.touch) return d.ratio >= 3 || d.short >= 700 ? 3 : 2;
  return d.cores < 4 ? 1 : 3;
}

export function firstLevel(w) {
  var n = w.navigator;
  try {
    var kept = JSON.parse(w.localStorage.getItem('level'));
    var age = kept && Date.now() - kept.at;
    // Three days, so a computer that was only busy gets another chance.
    if (kept && [0, 1, 2, 3].indexOf(kept.level) >= 0 && age >= 0 && age < 2592e5) return kept;
  } catch {
    // Storage can be closed. Then the guess has to do.
  }
  return {
    level: guessLevel({
      cores: n.hardwareConcurrency || 4,
      memory: n.deviceMemory,
      touch: w.matchMedia('(pointer: coarse)').matches,
      ratio: w.devicePixelRatio || 1,
      short: Math.min(w.screen.width, w.screen.height),
      saves: Boolean(n.connection && n.connection.saveData),
    }),
  };
}

const listeners = new Set();
const known = globalThis.__galaxy?.known ?? (typeof document === 'undefined' ? { level: FULL } : firstLevel(globalThis));
let level = known.level;
let slow = known.slow ?? NONE;

const mark = () => {
  if (typeof document !== 'undefined') document.documentElement.dataset.level = level;
};
mark();

export const levelNow = () => level;

/** The lowest level that was measured and was too much, 4 without one. */
export const slowFrom = () => slow;

/** `keeps` is for what was measured. A guess is made again on every visit. */
export const setLevel = (next, { from = slow, keeps = false } = {}) => {
  slow = from;
  if (keeps) {
    try {
      localStorage.setItem('level', JSON.stringify({ level: next, slow, at: Date.now() }));
    } catch {
      // Then it is measured again next time.
    }
  }
  if (next === level) return;
  level = next;
  mark();
  listeners.forEach((listener) => listener());
};

export const onLevel = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
