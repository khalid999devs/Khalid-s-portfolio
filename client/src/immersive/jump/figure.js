// A body of 33 points, the same ones a pose model reports. In metres, the
// ground at zero and up as negative, seen slightly from the side.

const SEEN = 0.72;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Writes the 33 joints for a pose into `out` as x, y pairs. */
export const pose = ({ bend = 0, arm = 0.12, toe = 0, lift = 0 }, out) => {
  const set = (i, x, y, z) => {
    out[2 * i] = x * SEEN + z * 0.72;
    out[2 * i + 1] = -(y - z * 0.1);
  };
  const lean = 0.8 * bend;
  const ankle = 0.085 + 0.17 * Math.sin(toe);
  const hipX = -0.26 * bend;
  const hipY = 0.93 + 0.13 * Math.sin(toe) - 0.36 * bend + lift;

  for (const [s, o] of [[1, 0], [-1, 1]]) {
    const z = 0.1 * s;
    const ax = -0.05 * Math.sin(toe);
    const ay = ankle + lift;
    const dx = hipX - ax;
    const dy = hipY - ay;
    const d = Math.min(0.879, Math.hypot(dx, dy));
    const w = Math.atan2(dy, dx);
    const k = Math.acos(clamp(d / 0.88, -1, 1));
    set(23 + o, hipX, hipY, z);
    set(25 + o, ax + 0.44 * Math.cos(w - k), ay + 0.44 * Math.sin(w - k), z * 1.25);
    set(27 + o, ax, ay, z * 1.1);
    set(29 + o, ax - 0.06 * Math.cos(toe) - 0.03, ay - 0.06 * Math.cos(toe) + 0.02 * Math.sin(toe), z * 1.1);
    set(31 + o, ax + 0.17 * Math.cos(toe * 1.5), ay - 0.075 - 0.13 * Math.sin(toe), z * 1.2);

    const sx = hipX + 0.5 * Math.sin(lean);
    const sy = hipY + 0.5 * Math.cos(lean);
    const sz = 0.185 * s;
    const a = arm - lean * 0.3;
    const e = a + 0.35 + 0.25 * Math.max(0, -arm);
    const ex = sx + 0.29 * Math.sin(a);
    const ey = sy - 0.29 * Math.cos(a);
    const wx = ex + 0.26 * Math.sin(e);
    const wy = ey - 0.26 * Math.cos(e);
    set(11 + o, sx, sy, sz);
    set(13 + o, ex, ey, sz * 1.25);
    set(15 + o, wx, wy, sz * 1.15);
    set(17 + o, wx + 0.09 * Math.sin(e), wy - 0.09 * Math.cos(e), sz * 1.3);
    set(19 + o, wx + 0.1 * Math.sin(e + 0.2), wy - 0.1 * Math.cos(e + 0.2), sz * 1.12);
    set(21 + o, wx + 0.06 * Math.sin(e + 0.9), wy - 0.06 * Math.cos(e + 0.9), sz);
  }

  const q = lean * 0.62;
  const nx = hipX + 0.5 * Math.sin(lean) + 0.2 * Math.sin(q);
  const ny = hipY + 0.5 * Math.cos(lean) + 0.2 * Math.cos(q);
  const face = (i, a, b, z) =>
    set(i, nx + a * Math.cos(q) + b * Math.sin(q), ny - a * Math.sin(q) + b * Math.cos(q), z);
  face(0, 0.13, 0.02, 0);
  for (const [s, o] of [[1, 0], [-1, 3]]) {
    face(1 + o, 0.105, 0.055, 0.022 * s);
    face(2 + o, 0.1, 0.057, 0.038 * s);
    face(3 + o, 0.09, 0.055, 0.054 * s);
  }
  face(7, 0, 0.03, 0.078);
  face(8, 0, 0.03, -0.078);
  face(9, 0.1, -0.035, 0.026);
  face(10, 0.1, -0.035, -0.026);
  return out;
};
