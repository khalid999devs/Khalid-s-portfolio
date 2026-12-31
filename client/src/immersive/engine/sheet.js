// Which square of the first sheet each dot of the network was. Every dot gets a
// near one, so the sheet turns into the network without a long way for anybody.

const WIDE = 200; // the texture this goes into
const COPIES = 8; // squares that gather into one node

// The same dice as in the shader.
const hash = (x) => {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
};
const dice = (id, salt) => (hash((id * 4 + Math.imul(salt, 0x9e3779b9)) | 0) >>> 8) / 16777216;
const spread = (x) => 2 * (x - Math.floor(x)) - 1;

// node() of the shader before anything is sorted.
const nodeAt = (i, side) => {
  const y = spread(i * 0.618034 + 0.31 * side + 0.5);
  const x = 2 * dice(i, side > 0 ? 28 : 29) - 1;
  return [0.39 * side + 0.11 * x * Math.sqrt(1 - 0.75 * y * y), 0.49 * y];
};

/** Where each dot goes to, for `n` numbers and a sheet of `side` by `side`. */
export const goals = (n, side) => {
  const all = side * side;
  const first = 2 * n * COPIES + 64;
  const many = n * 5;
  const dots = Math.floor((all - first) / many);
  const to = new Float32Array(all * 2);
  const nodes = [-1, 1].map((way) => Array.from({ length: n }, (_, i) => nodeAt(i, way)));
  for (let id = 0; id < all; id += 1) {
    const step = Math.floor((id - first) / many);
    let x = (dice(id, 40) - 0.5) * 0.84;
    let y = (dice(id, 41) - 0.5) * 0.84;
    if (id < first - 64) {
      // The bright squares stand all over their half and gather from there.
      const way = Math.floor(id / n) % 2 ? 1 : -1;
      x = way * Math.abs(x);
      y = nodes[way > 0 ? 1 : 0][id % n][1] * 0.82 + y * 0.2;
    } else if (id >= first && step < dots) {
      const t = (id - first) % many;
      const i = t % n;
      const c = Math.floor(t / n);
      let j = i;
      if (c > 1) j = (i + 8 + Math.floor(dice(t, 31) * (n - 15))) % n;
      else if (c) j = i - (i % 8) + ((i + 3) % 8);
      const u = (((step * 101) % dots) + 0.5) / dots;
      const a = nodes[0][i];
      const b = nodes[1][j];
      x = a[0] + (b[0] - a[0]) * u;
      y = a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u) + Math.sin(Math.PI * u) * (dice(t, 34) - 0.5) * 0.24;
    }
    to[id * 2] = x;
    to[id * 2 + 1] = y;
  }
  return to;
};

/** Column and row of every dot, as a layer of the picture texture. */
export const sheetOf = (n, side) => {
  const to = goals(n, side);
  const data = new Uint8Array(WIDE * WIDE * 4);
  // From left to right into columns, then each column from top to bottom. A key
  // is the place and behind it the dot, so plain numbers get sorted.
  const keys = new Float64Array(side * side);
  const key = (id, axis) => Math.round((to[id * 2 + axis] + 2) * 1e5) * 65536 + id;
  for (let id = 0; id < keys.length; id += 1) keys[id] = key(id, 0);
  keys.sort();
  for (let col = 0; col < side; col += 1) {
    const column = keys.subarray(col * side, (col + 1) * side);
    for (let row = 0; row < side; row += 1) column[row] = key(column[row] % 65536, 1);
    column.sort();
    for (let row = 0; row < side; row += 1) {
      const at = (column[row] % 65536) * 4;
      data[at] = col;
      data[at + 1] = row;
    }
  }
  return data;
};
