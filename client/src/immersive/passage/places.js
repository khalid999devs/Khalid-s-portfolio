// The pages as stars. Home is the core, the others stand on the two arms.
const PLACES = {
  '/': { r: 0, arm: 0 },
  '/projects': { r: 0.4, arm: 0 },
  '/about-me': { r: 0.52, arm: 1 },
  '/blog': { r: 0.66, arm: 0 },
  '/coding-lab': { r: 0.78, arm: 1 },
  '/contact': { r: 0.94, arm: 0 },
};
if (import.meta.env?.VITE_IS_UPWORK === 'true') ['/blog', '/contact'].forEach((path) => delete PLACES[path]);

export const PATHS = Object.keys(PLACES);
const LENS = 0.55;

/** Where a page stands at a time, from the middle of the galaxy. The same turn and lean as sky() in the shader. */
export const placeAt = (index, time) => {
  const { r, arm } = PLACES[PATHS[index]];
  const turn = arm * Math.PI + 3.7 * Math.log(r + 0.1) + time * 0.04;
  const x = Math.cos(turn) * r;
  const flat = Math.sin(turn) * r;
  const y = flat * 0.36;
  const near = 1 / (1 - LENS * flat * 0.93);
  return [(0.95 * x - 0.31 * y) * near, (0.31 * x + 0.95 * y) * near];
};
