import { createGalaxy } from './galaxy';
import { PATHS, placeAt } from './places';

const clamp = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, k) => a + (b - a) * k;
const SWIRL = 24; // seconds of turning that happen while the stars come in

/**
 * Moves the camera and draws. Runs in a worker where the browser can, so a page
 * that is being built can't hold it up. `epoch` is when the page itself
 * started, so the home page can go on with the same galaxy at the same turn.
 * `onPace` is told once the stars stand, and how long a frame took until then, so
 * the first second of a visit already says what the device can do.
 */
export const createFlight = (canvas, epoch, onPace) => {
  const galaxy = createGalaxy(canvas);
  if (!galaxy) return null;

  const clock = () => performance.timeOrigin + performance.now() - epoch;
  const next = globalThis.requestAnimationFrame?.bind(globalThis) ?? ((draw) => setTimeout(draw, 16));
  const value = { form: 0, fly: 0, light: 0, map: 0 };
  const speed = { form: 0, fly: 0, light: 0, map: 0 };
  const legs = {};
  const pull = { x: 0, y: 0, vx: 0, vy: 0 };
  const lit = new Float32Array(PATHS.length);
  const pages = new Float32Array(PATHS.length * 3);

  let view = { width: 1, height: 1, ratio: 1, count: 10000 };
  let request = 0;
  let last = 0;
  let pointed = -1;
  let path = null;
  let reach = 0;
  let flow = 0;
  let after = null;
  let paces = [];

  // From where a value is, at the speed it has, to where it should rest.
  const follow = (name, now) => {
    const leg = legs[name];
    if (!leg) return false;
    const u = clamp((now - leg.start) / leg.ms);
    const h = u * u * (3 - 2 * u);
    value[name] = clamp(leg.from + (leg.to - leg.from) * h + leg.push * leg.ms * u * (1 - u) ** 2);
    speed[name] = ((leg.to - leg.from) * 6 * u * (1 - u)) / leg.ms + leg.push * (1 - u) * (1 - 3 * u);
    if (u < 1) return true;
    speed[name] = 0;
    delete legs[name];
    return false;
  };

  const frame = () => {
    request = 0;
    const now = clock();
    const step = Math.min(now - last, 50) / 1000;
    if (last < now) paces.push(now - last);
    last = now;
    let moving = false;
    Object.keys(value).forEach((name) => {
      moving = follow(name, now) || moving;
    });

    const { width, height } = view;
    const large = Math.max(width, height);
    const time = now / 1000 + SWIRL * (value.form - 1) + 5 * value.fly;
    const wide = width > height; // beside the names, else above them
    const low = height <= (wide ? 520 : 600);

    // The star that is pointed at comes to one place, and the galaxy with it.
    const goal = pointed < 0 ? [0, 0] : placeAt(pointed, time).map((part) => -part * 0.9);
    ['x', 'y'].forEach((axis, i) => {
      const v = `v${axis}`;
      pull[v] += ((goal[i] - pull[axis]) * 26 - pull[v] * 10.2) * step;
      pull[axis] += pull[v] * step;
    });

    const m = value.map;
    const scale = mix(large * 0.6, wide ? Math.min(large * 0.62, height * 1.15) : Math.min(width * (low ? 0.68 : 0.8), height * 0.55), m);
    const at = [
      mix(width / 2, width * (wide ? (low ? 0.74 : 0.7) : 0.5), m) + pull.x * scale * m,
      mix(height / 2, height * (wide ? (low ? 0.4 : 0.46) : low ? 0.19 : 0.23), m) + pull.y * scale * m,
      scale,
    ];
    PATHS.forEach((_, i) => {
      lit[i] += ((i === pointed ? 1 : 0) - lit[i]) * (1 - Math.exp(-step * 7));
      const [x, y] = placeAt(i, time);
      pages.set([at[0] + x * scale, at[1] + y * scale, lit[i]], i * 3);
    });

    flow += ((path && pointed >= 0 ? 1 : 0) - flow) * (1 - Math.exp(-step * 8));
    reach = Math.min(1.12, reach + step * 1.5);
    const end = pointed < 0 ? [0, 0] : [pages[pointed * 3], pages[pointed * 3 + 1]];

    // Smaller, the same stars stand closer together and would burn out. Much larger, they fade.
    const light = value.light * mix(1, (scale < 900 ? scale / 900 : Math.max(1, scale / 1200)) ** 0.6, m);
    const drawn = galaxy.draw({
      ...view,
      ...value,
      light,
      at,
      time,
      pages,
      path: path && [...path, mix(path[0], end[0], 0.55), path[1] + (end[1] - path[1]) * 0.05],
      end,
      flow: [reach, flow],
    });
    // Still compiling: the journey waits for its first picture.
    if (!drawn) {
      Object.values(legs).forEach((leg) => (leg.start += step * 1000));
      paces = [];
    }

    if (!moving && after) {
      const done = after;
      after = null;
      done();
    }
    // `done` may have started the next journey, and with it the loop.
    if (value.light > 0 || moving) request ||= next(frame);
    else if (!request) galaxy.rest();
  };

  const go = (to, ms) => {
    const now = clock();
    Object.entries(to).forEach(([name, target]) => {
      legs[name] = { from: value[name], push: speed[name], to: target, ms, start: now };
    });
    if (request) return;
    last = now;
    request = next(frame);
  };

  return {
    size(now) {
      view = now;
    },
    /** The stars come in and form the galaxy. */
    gather(ms) {
      paces = [];
      after = () => {
        // The first one also starts the graphics up.
        const known = paces.slice(1).sort((a, b) => a - b);
        onPace?.(known.length > 4 ? known[known.length >> 1] : 0);
      };
      if (value.light === 0) Object.assign(value, { form: 0, fly: 0, map: 0 });
      go({ form: 1, fly: 0, light: 1 }, ms);
    },
    /** Through the galaxy to what is behind it. */
    through(ms) {
      go({ form: 1, fly: 1, light: 0 }, ms);
      after = () => Object.assign(value, { form: 0, fly: 0, map: 0 });
    },
    /** It stays where it is and hands over to the one of the home page. */
    settle(ms) {
      pointed = -1;
      path = null;
      go({ form: 1, fly: 0, map: 0 }, value.map ? ms : 1);
      after = () => go({ light: 0 }, 420);
    },
    map(on, ms) {
      if (!on) path = null;
      go({ map: on ? 1 : 0 }, ms);
    },
    /** `from` is where the name of the page ends, in css px. */
    point(index, from) {
      if (index !== pointed) reach = 0;
      pointed = index;
      path = from;
    },
  };
};
