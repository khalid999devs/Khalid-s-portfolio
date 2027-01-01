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

/** 0 to `count`, sorted by what `valueOf` says. Plain numbers sort many times faster than a comparison. */
const inOrder = (count, valueOf) => {
  const keys = new Float64Array(count);
  for (let i = 0; i < count; i += 1) keys[i] = Math.round(valueOf(i) * 1e6) * 65536 + i;
  return Array.from(keys.sort(), (key) => key % 65536);
};

/** Draws every visible word of `root` where it stands. Returns the picture. */
export const written = (root, { left, top, width, height }) => {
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
 * One place on the ink of a `written` picture for each dot, packed like the
 * clouds of the engine. The first words leave first. Null when nothing is on
 * the screen.
 */
export const inkOf = ({ data, width, height }, whole) => {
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
  const ids = inOrder(dots, (i) => dice(i * step, 9)).map((i) => i * step);
  // Spread over all of the ink, then sorted by lines with loose ends.
  const spread = ids.map((_, i) => ink[Math.floor(((i + Math.random()) / dots) * ink.length)]);
  const places = inOrder(dots, (i) => Math.floor(spread[i] / width) + (spread[i] % width) * 0.12 + Math.random() * 90).map((i) => spread[i]);

  const radius = Math.min(3, Math.max(0.56, (Math.sqrt(area / dots) / 1.78) * 1.12));
  const light = Math.round((radius / 3) * 255);
  const packed = new Uint8Array(ALL * 4);
  ids.forEach((id, i) => {
    const at = places[i];
    const x = Math.round((((at % width) + Math.random()) / width) * SIDE);
    const y = Math.round(((Math.floor(at / width) + Math.random()) / height) * SIDE);
    packed.set([x & 255, ((x >> 8) & 15) | ((y & 15) << 4), y >> 4, light], id * 4);
  });
  return packed;
};
