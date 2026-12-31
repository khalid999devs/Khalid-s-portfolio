// Turns models/scene.glb into dots for the ending of the home page.
//
//   node scripts/build-robot.mjs
//
// Every dot lies on the surface and is 8 bytes: x, y, z in 12 bits, its part in
// 4, its normal in 16 and the brightness of the texture in 8. They are in
// random order, so the first file alone is the whole robot, only coarser.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const COARSE = 10000;
const ALL = 40000;
const TEXTURE = 1024;

const file = readFileSync(new URL('./models/scene.glb', import.meta.url));
const size = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + size));
const bin = file.subarray(28 + size);

const read = (index) => {
  const a = gltf.accessors[index];
  const v = gltf.bufferViews[a.bufferView];
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
  const [bytes, get] = {
    5123: [2, (o) => bin.readUInt16LE(o)],
    5125: [4, (o) => bin.readUInt32LE(o)],
    5126: [4, (o) => bin.readFloatLE(o)],
  }[a.componentType];
  const stride = v.byteStride || bytes * n;
  const start = (v.byteOffset || 0) + (a.byteOffset || 0);
  return Array.from({ length: a.count }, (_, i) =>
    Array.from({ length: n }, (_, k) => get(start + i * stride + k * bytes))
  );
};

const image = gltf.images[gltf.textures[0].extensions.EXT_texture_webp.source];
const view = gltf.bufferViews[image.bufferView];
const folder = mkdtempSync(join(tmpdir(), 'robot-'));
writeFileSync(join(folder, 'c.webp'), bin.subarray(view.byteOffset, view.byteOffset + view.byteLength));
const grey = execFileSync(
  'ffmpeg',
  ['-v', 'error', '-i', join(folder, 'c.webp'), '-vf', `scale=${TEXTURE}:${TEXTURE},format=gray`, '-f', 'rawvideo', '-'],
  { maxBuffer: 1 << 26 }
);
rmSync(folder, { recursive: true });

const times = (a, b) =>
  Array.from({ length: 16 }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < 4; k += 1) sum += a[k * 4 + (i % 4)] * b[Math.floor(i / 4) * 4 + k];
    return sum;
  });
const matrixOf = (node) => {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation || [0, 0, 0, 1];
  const [a, b, c] = node.scale || [1, 1, 1];
  const [p, q, r] = node.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0,
    2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0,
    2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0,
    p, q, r, 1,
  ];
};
const move = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
const minus = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a) => Math.hypot(...a);
const unit = (a) => a.map((v) => v / (length(a) || 1));

const PARTS = [[/^Head/, 1], [/^Wing.*_I/, 2], [/^Wing.*_D/, 3], [/^(Cannon|Shoulder)/, 4]];
const faces = [];
const pivots = {};
const walk = (index, parent) => {
  const node = gltf.nodes[index];
  const world = times(parent, matrixOf(node));
  if (node.mesh != null) {
    const part = PARTS.find(([name]) => name.test(node.name))?.[1] ?? 0;
    pivots[node.name] = world.slice(12, 15).map((v) => +v.toFixed(3));
    for (const p of gltf.meshes[node.mesh].primitives) {
      const at = read(p.attributes.POSITION).map((v) => move(world, v));
      const uv = read(p.attributes.TEXCOORD_0);
      const order = read(p.indices).flat();
      const smooth = at.map(() => [0, 0, 0]);
      const seen = new Map();
      const key = (v) => v.map((c) => c.toFixed(4)).join();
      for (let i = 0; i < order.length; i += 3) {
        const [a, b, c] = order.slice(i, i + 3);
        const n = cross(minus(at[b], at[a]), minus(at[c], at[a]));
        for (const k of [a, b, c]) {
          const same = seen.get(key(at[k])) || [0, 0, 0];
          seen.set(key(at[k]), same.map((v, d) => v + n[d]));
        }
      }
      at.forEach((v, i) => (smooth[i] = unit(seen.get(key(v)) || [0, 0, 1])));
      for (let i = 0; i < order.length; i += 3) {
        const ids = order.slice(i, i + 3);
        const [a, b, c] = ids.map((k) => at[k]);
        const n = cross(minus(b, a), minus(c, a));
        faces.push({ at: [a, b, c], uv: ids.map((k) => uv[k]), n: unit(n), soft: ids.map((k) => smooth[k]), area: length(n) / 2, part });
      }
    }
  }
  (node.children || []).forEach((child) => walk(child, world));
};
gltf.scenes[gltf.scene || 0].nodes.forEach((n) => walk(n, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));

let seed = 11;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// It never turns far, so what looks away from the reader is left out.
const total = [];
let sum = 0;
for (const f of faces) {
  sum += f.n[2] > -0.35 || f.part === 2 || f.part === 3 ? f.area * (f.part === 1 ? 1.5 : 1) : 0;
  total.push(sum);
}
const dots = [];
while (dots.length < ALL) {
  const pick = random() * sum;
  let lo = 0;
  let hi = total.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (total[mid] < pick) lo = mid + 1;
    else hi = mid;
  }
  const f = faces[lo];
  let [u, v] = [random(), random()];
  if (u + v > 1) [u, v] = [1 - u, 1 - v];
  const blend = (three) => three[0].map((_, i) => three[0][i] * (1 - u - v) + three[1][i] * u + three[2][i] * v);
  const [s, t] = blend(f.uv).map((c) => Math.min(TEXTURE - 1, Math.floor((c - Math.floor(c)) * TEXTURE)));
  dots.push({ at: blend(f.at), n: unit(blend(f.soft)), light: grey[t * TEXTURE + s], part: f.part });
}

const low = [0, 1, 2].map((i) => Math.min(...dots.map((d) => d.at[i])));
const high = [0, 1, 2].map((i) => Math.max(...dots.map((d) => d.at[i])));
const scale = Math.max(...high.map((h, i) => h - low[i]));
const middle = high.map((h, i) => (h + low[i]) / 2);
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 127.5 + 127.5)));
const out = Buffer.alloc(ALL * 8);
dots.forEach((d, i) => {
  const [x, y, z] = d.at.map((v, k) => Math.round(((v - middle[k]) / scale + 0.5) * 4095));
  out.set([x & 255, (x >> 8) | ((y & 15) << 4), y >> 4, z & 255], i * 8);
  out.set([(z >> 8) | (d.part << 4), byte(d.n[0]), byte(d.n[1]), d.light], i * 8 + 4);
});
[0, COARSE, COARSE * 2, ALL].slice(0, -1).forEach((first, i, starts) => {
  const part = out.subarray(first * 8, (starts[i + 1] ?? ALL) * 8);
  writeFileSync(new URL(`../public/dots/robot-${i}.bin`, import.meta.url), part);
});
const inUnit = (p) => p.map((v, k) => +((v - middle[k]) / scale).toFixed(3));
console.log('size', high.map((h, i) => +((h - low[i]) / scale).toFixed(3)));
console.log(Object.fromEntries(Object.entries(pivots).map(([k, p]) => [k, inUnit(p)])));

if (process.argv[2]) {
  const N = 700;
  const picture = Buffer.alloc(N * N, 20);
  for (const d of dots) {
    if (d.n[2] < 0) continue;
    const x = Math.floor(((d.at[0] - middle[0]) / scale + 0.5) * (N - 1));
    const y = Math.floor((0.5 - (d.at[1] - middle[1]) / scale) * (N - 1));
    picture[y * N + x] = Math.max(picture[y * N + x], Math.min(255, d.light * (0.3 + 0.9 * d.n[2])));
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${N}x${N}`, '-i', '-', process.argv[2]], { input: picture });
}
