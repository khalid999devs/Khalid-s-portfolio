import { CALM, FULL, LIGHT } from '../../animations/level.js';

// What a level means for the engine. Every device draws all the dots: half of
// them saved no time even without a graphics card, and the portrait looked
// coarse. The pixels are what costs. `awake` is how long it goes on moving
// when nobody does anything.
export const LEVELS = [
  { name: 'calm', ratio: 1, awake: 0 },
  { name: 'light', ratio: 1.25, awake: 6000 },
  { name: 'medium', ratio: 1.5, awake: 20000 },
  { name: 'full', ratio: 2, awake: 20000 },
];

const SLOW_MS = 22;
const CAPPED_MS = 40;
export const SEVERE_MS = 45;
const GAP_MS = 120; // once it is a hidden tab or a pause, twice in a row a slow device
const PAUSE_MS = 1500;
const WINDOW = 45;
const SPAN_MS = 1500; // a window ends after this too, or a slow device waits longest
const FEWEST = 6;
const SLOW_WINDOWS = 3;
const SEVERE_WINDOWS = 2;
const GOOD_WINDOWS = 4;
const COOLDOWN_MS = 2500;
const CLIMB_MS = 8000;
const REST_MS = 30000;
const RETURNS = 2;

/**
 * Watches frame times and says when to move a level down or up. `slow` is the
 * lowest level that was too much before, `most` the highest one it may reach.
 */
export const createGovernor = (first, onChange, { slow: before = FULL + 1, most = FULL } = {}) => {
  let current = first;
  let tooMuch = before;
  let times = [];
  let span = 0;
  let average = 0;
  let long = false;
  let changedAt = null;
  let limit = SLOW_MS;
  let slowWindows = 0;
  let goodWindows = 0;
  let last = null; // what the last step down came from
  let returns = before > FULL ? 0 : 1;

  const move = (to, now) => {
    current = to;
    changedAt = now;
    slowWindows = 0;
    goodWindows = 0;
    onChange(current, tooMuch);
  };

  return {
    get level() {
      return current;
    },
    get average() {
      return average;
    },
    frame(ms, now) {
      changedAt ??= now - COOLDOWN_MS;
      const pause = ms > PAUSE_MS || (ms > GAP_MS && !long);
      long = ms > GAP_MS && ms <= PAUSE_MS;
      if (pause) return;
      times.push(ms);
      span += ms;
      if (times.length < WINDOW && (span < SPAN_MS || times.length < FEWEST)) return;
      // The middle one, so a few long frames don't count.
      average = times.sort((a, b) => a - b)[times.length >> 1];
      times = [];
      span = 0;
      if (now - changedAt < COOLDOWN_MS) return;

      if (last) {
        const held = last.average < CAPPED_MS && average > last.average * 0.85;
        if (held) {
          // Drawing less changed nothing. The browser holds the rate itself, as
          // phones do to save power, so the quality comes back.
          limit = last.average * 1.25;
          tooMuch = last.tooMuch;
          move(current + 1, now);
        }
        last = null;
      } else if (average > limit) {
        slowWindows += 1;
        goodWindows = 0;
        const severe = average > SEVERE_MS;
        if (slowWindows < (severe ? SEVERE_WINDOWS : SLOW_WINDOWS)) return;
        // Not quite smooth is still better than nothing at all.
        if (current === CALM || (current === LIGHT && !severe)) return;
        last = severe ? null : { average, tooMuch };
        tooMuch = Math.min(tooMuch, current);
        move(severe && current > LIGHT ? LIGHT : current - 1, now);
      } else {
        slowWindows = 0;
        goodWindows += 1;
        if (current >= most || goodWindows < GOOD_WINDOWS) return;
        // One that was too much gets a second chance, later. Another program
        // may have been busy.
        const again = current + 1 >= tooMuch;
        if (again && returns >= RETURNS) return;
        if (now - changedAt < (again ? REST_MS * 4 ** returns : CLIMB_MS)) return;
        if (again) returns += 1;
        move(current + 1, now);
      }
    },
  };
};
