// A small, honest model of measuring a jump from video. Written for this page;
// it is not the code of any product.
//
// A camera sees the feet a few times a second and a little wrong each time.
// Two ways to read the height from that, and they fail differently.

export const G = 9.81;
const LINE = 0.05; // metres above the ground that count as "in the air"

export const flightOf = (height) => Math.sqrt((8 * height) / G);
export const heightOf = (flight) => (G * flight * flight) / 8;

/** How far off the height is when a jump is timed one picture wrong. */
export const onePictureOff = (height, fps) => {
  const t = flightOf(height);
  return heightOf(t + 1 / fps) - height;
};

export const createRandom = (seed) => {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const normal = (random) =>
  Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

/** What the camera reports: the height of the feet, picture by picture. */
export const film = ({ height, fps, noise, seed, before = 0.35, after = 0.45 }) => {
  const random = createRandom(seed);
  const flight = flightOf(height);
  const speed = (G * flight) / 2;
  const offset = random() / fps; // the shutter does not wait for the jump
  const samples = [];
  for (let t = -before + offset; t < flight + after; t += 1 / fps) {
    const true_ = t > 0 && t < flight ? speed * t - (G * t * t) / 2 : 0;
    samples.push({ t, y: true_ + normal(random) * noise });
  }
  return { samples, flight };
};

const runsAbove = (samples) => {
  const runs = [];
  let run = null;
  samples.forEach(({ y }, i) => {
    if (y > LINE) {
      if (!run) runs.push((run = [i, i]));
      run[1] = i;
    } else run = null;
  });
  return runs;
};

/**
 * Reading 1: time from the first picture in the air to the first one back down.
 * The line sits a little above the ground, so its height is added back.
 */
export const byPicture = (samples) => {
  const runs = runsAbove(samples);
  if (!runs.length) return { jumps: 0, height: 0 };
  const [first, end] = runs[0];
  const down = samples[Math.min(end + 1, samples.length - 1)].t;
  return {
    jumps: runs.length,
    from: samples[first].t,
    to: down,
    height: heightOf(down - samples[first].t) + LINE,
  };
};

const fitGravity = (air) => {
  const n = air.length;
  let st = 0;
  let sz = 0;
  let stt = 0;
  let stz = 0;
  for (const { t, y } of air) {
    const z = y + (G * t * t) / 2;
    st += t;
    sz += z;
    stt += t * t;
    stz += t * z;
  }
  const v = (n * stz - st * sz) / (n * stt - st * st);
  const c = (sz - v * st) / n;
  const height = Math.max(0, c + (v * v) / (2 * G));
  const middle = v / G;
  const half = flightOf(height) / 2;
  return { from: middle - half, to: middle + half, height, v, c };
};

/**
 * Reading 2: gravity is known, so every picture in the air says something about
 * the same curve. With the bend of the curve fixed only a line is left to fit.
 */
export const byGravity = (samples) => {
  // Holes of a picture or two inside a jump are noise, not landings.
  const joined = runsAbove(samples).reduce((list, run) => {
    const before = list.at(-1);
    if (before && samples[run[0]].t - samples[before[1]].t < 0.09) before[1] = run[1];
    else list.push([...run]);
    return list;
  }, []);
  const span = ([a, b]) => samples[b].t - samples[a].t;
  const best = joined.sort((p, q) => span(q) - span(p))[0];
  if (!best || best[1] - best[0] < 2) return { jumps: 0, height: 0 };

  // Fit, keep the pictures that lie inside the jump just found, fit again.
  let fit = fitGravity(samples.slice(best[0], best[1] + 1));
  for (let i = 0; i < 2; i += 1) {
    const inside = samples.filter(({ t }) => t > fit.from && t < fit.to);
    if (inside.length < 3) break;
    fit = fitGravity(inside);
  }
  return { jumps: 1, ...fit };
};
