import { G, heightOf } from './model.js';

// A phone that falls freely weighs nothing, so its sensor reads close to zero
// from the moment the feet leave the ground until they are back.
const FREE = 0.42 * G;
const PUSH = 1.25 * G;
const HOLE = 0.05; // seconds an arm may shake the phone inside a jump
const SHORT = 0.18;
const LONG = 0.95; // 1.1 metres, nobody jumps that with a phone in the hand

/**
 * Finds a jump in what the motion sensor says. `feed` takes the time in seconds
 * and the force in m/s², `onFlight` gets the height, or null for a throw.
 */
export const createFlightFinder = (onFlight) => {
  let before = null;
  let pushed = -1;
  let from = null;
  let to = null;
  let hit = 0;
  const forget = () => {
    from = null;
    to = null;
    hit = 0;
  };

  return (t, force) => {
    const last = before;
    before = { t, force };
    if (!last || t <= last.t) return;
    // Where the line was crossed lies between two readings.
    const crossed = () => last.t + ((FREE - last.force) / (force - last.force)) * (t - last.t);

    if (from === null) {
      if (force > PUSH) pushed = t;
      if (force < FREE && last.force >= FREE && t - pushed < 0.4) from = crossed();
      return;
    }
    if (to === null) {
      if (force < FREE) return;
      to = crossed();
      hit = force;
      return;
    }
    if (force < FREE && t - to < HOLE && hit < PUSH) {
      to = null;
      return;
    }
    hit = Math.max(hit, force);
    if (t - to < 0.14) return;
    const time = to - from;
    const landed = hit > PUSH;
    forget();
    if (time > LONG) onFlight(null);
    else if (time > SHORT && landed) onFlight(heightOf(time));
  };
};
