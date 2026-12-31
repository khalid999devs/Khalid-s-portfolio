import { flightOf } from './model';
import { pose } from './figure';

export const SLOW = 2; // the flight is played at half speed so it can be followed
const LAUNCH = 0.13;
const LAND = 0.2;
const RISE = 0.75;

const clamp = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));

/** Moves the body: standing, crouching while held, jumping, landing. */
export const createJumper = ({ onFlight, onDone }) => {
  let phase = 'stand';
  let since = 0;
  let charge = 0;
  let height = 0;
  let flight = 0;
  let low = 0;
  let wish = 0;
  const go = (next, now) => {
    phase = next;
    since = now;
  };
  const release = (now) => {
    if (phase !== 'hold') return;
    charge = clamp((now - since) / 900);
    height = wish || 0.12 + 0.43 * charge;
    wish = 0;
    flight = flightOf(height);
    low = smooth((now - since) / 280);
    go('launch', now);
  };

  return {
    get phase() {
      return phase;
    },
    hold(now) {
      if (phase === 'stand') go('hold', now);
    },
    /** Lets go. How long it was held decides the height, 12 to 55 cm. */
    release,
    /** Repeats a jump of a known height, after the one it is in. */
    repeat(target, now) {
      wish = target;
      if (phase === 'stand') go('hold', now);
    },
    /** Returns true while the body moves. */
    step(now, joints) {
      const t = (now - since) / 1000;
      let p = { bend: 0.03, arm: 0.12, toe: 0, lift: 0 };
      if (phase === 'hold') {
        const k = smooth(t / 0.28);
        const deep = 0.7 + 0.3 * clamp(t / 0.9);
        p = { bend: 0.03 + 0.97 * k * deep, arm: mix(0.12, -1.05, k), toe: 0, lift: 0 };
        if (wish && t > 0.5) release(now);
      } else if (phase === 'launch') {
        const k = clamp(t / LAUNCH) ** 1.8;
        p = { bend: mix(low, 0, k), arm: mix(-1.05 * low, 2.5, k), toe: 0.62 * k, lift: 0 };
        if (t >= LAUNCH) {
          go('air', now);
          onFlight({ height, flight });
        }
      } else if (phase === 'air') {
        const u = clamp(t / (flight * SLOW));
        p = {
          bend: 0.12 * u,
          arm: u < 0.5 ? mix(2.5, 2.8, 2 * u) : mix(2.8, 1.7, 2 * u - 1),
          toe: u < 0.5 ? mix(0.62, 0.75, 2 * u) : mix(0.75, 0.3, 2 * u - 1),
          lift: 4 * height * u * (1 - u),
        };
        if (u >= 1) go('land', now);
      } else if (phase === 'land') {
        const down = smooth(t / LAND);
        const up = smooth((t - LAND) / RISE);
        p = {
          bend: mix(mix(0.12, 0.72, down), 0.03, up),
          arm: mix(mix(1.7, 0.9, down), 0.12, up),
          toe: 0.3 * (1 - down),
          lift: 0,
        };
        if (t >= LAND + RISE) {
          go(wish ? 'hold' : 'stand', now);
          onDone();
        }
      }
      pose(p, joints);
      return phase !== 'stand';
    },
  };
};
