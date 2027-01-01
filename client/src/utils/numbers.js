export const clamp = (x, least = 0, most = 1) => Math.min(most, Math.max(least, x));

/** From `a` to `b`, `k` of the way. */
export const mix = (a, b, k) => a + (b - a) * k;

/** 0 to 1 with a soft start and a soft end. */
export const smooth = (x) => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};

/** The same number from 0 to 1 for the same `n`. */
export const dice = (n) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

const hash = (n) => {
  let x = n;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
};
/** The dice of the shader, so JavaScript knows what it throws for a dot. */
export const shaderDice = (id, salt) => (hash((id * 4 + Math.imul(salt, 0x9e3779b9)) | 0) >>> 8) / 16777216;
