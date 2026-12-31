import { ALL } from '../../immersive/engine/dots';

// Turns the words on the screen into the squares that fly away with them.

const SIDE = 4095;

// The same dice as in the shader, so JavaScript knows which dot leaves first.
const hash = (n) => {
  let x = n >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
};
const dice = (id, salt) => (hash((id * 4 + Math.imul(salt, 0x9e3779b9)) >>> 0) >>> 8) / 16777216;

/** Draws every visible word of `root` where it stands. Returns the picture. */
const written = (root, { left, top, width, height }) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const range = document.createRange();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (parent.closest('[data-no-ink], .sr-only') || !node.data.trim()) continue;
    const style = getComputedStyle(parent);
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if ('letterSpacing' in context) context.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    // What the visitor wrote is bright, and the words around it are not.
    context.globalAlpha = parent.closest('[data-ink]') ? 1 : 0.6;
    context.fillStyle = '#fff';
    for (const { 0: word, index } of node.data.matchAll(/\S+/g)) {
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const [box] = range.getClientRects();
      if (!box || box.bottom < top || box.top > top + height) continue;
      context.fillText(word, box.left - left, box.top - top + context.measureText(word).fontBoundingBoxAscent);
    }
  }
  return context.getImageData(0, 0, canvas.width, canvas.height);
};

/**
 * One place on the ink for each dot, packed like the clouds of the engine. The
 * first words leave first. Null when nothing is on the screen.
 */
export const inkOf = (root, view, whole) => {
  const { data, width, height } = written(root, view);
  const ink = [];
  let area = 0;
  for (let i = 3, at = 0; i < data.length; i += 4, at += 1) {
    if (data[i] < 40) continue;
    area += data[i] / 255;
    if (Math.random() * 255 < data[i]) ink.push(at);
  }
  if (ink.length < 50) return null;

  const dots = whole ? ALL : Math.ceil(ALL / 3);
  const step = whole ? 1 : 3;
  const ids = Array.from({ length: dots }, (_, i) => i * step).sort((a, b) => dice(a, 9) - dice(b, 9));
  // Spread over all of the ink, then sorted by lines with loose ends.
  const places = ids
    .map((_, i) => ink[Math.floor(((i + Math.random()) / dots) * ink.length)])
    .map((at) => [at, Math.floor(at / width) + (at % width) * 0.12 + Math.random() * 90])
    .sort((a, b) => a[1] - b[1]);

  const radius = Math.min(3, Math.max(0.56, (Math.sqrt(area / dots) / 1.78) * 1.12));
  const light = Math.round((radius / 3) * 255);
  const packed = new Uint8Array(ALL * 4);
  ids.forEach((id, i) => {
    const [at] = places[i];
    const x = Math.round((((at % width) + Math.random()) / width) * SIDE);
    const y = Math.round(((Math.floor(at / width) + Math.random()) / height) * SIDE);
    packed.set([x & 255, ((x >> 8) & 15) | ((y & 15) << 4), y >> 4, light], id * 4);
  });
  return packed;
};
