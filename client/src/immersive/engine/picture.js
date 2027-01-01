// Turns a picture into dots, darkest first. Four bytes each: column, row and
// the colour in 16 bits. Dots of one brightness stay next to each other, so
// they travel together.

const SIDE = 200;
const LEVELS = 28;

const rasterOf = (side) => {
  const wide = Math.floor(Math.sqrt((side * side) / 0.75));
  return [wide, Math.floor((side * side) / wide)];
};

export const sortPixels = (pixels, wide, high) => {
  const count = wide * high;
  const place = new Uint32Array(count);
  const slots = new Uint32Array(LEVELS + 1);
  const level = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    const p = i * 4;
    const light = (0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2]) / 256;
    level[i] = Math.floor(light * LEVELS);
    slots[level[i] + 1] += 1;
  }
  for (let l = 0; l < LEVELS; l += 1) slots[l + 1] += slots[l];
  // Column by column, so a level sweeps over the picture in one direction.
  for (let x = 0; x < wide; x += 1) {
    for (let y = 0; y < high; y += 1) {
      const i = y * wide + x;
      place[slots[level[i]]++] = i;
    }
  }
  const out = new Uint8Array(SIDE * SIDE * 4);
  for (let n = 0; n < count; n += 1) {
    const i = place[n];
    const p = i * 4;
    const colour = ((pixels[p] >> 3) << 11) | ((pixels[p + 1] >> 2) << 5) | (pixels[p + 2] >> 3);
    out.set([i % wide, Math.floor(i / wide), colour >> 8, colour & 255], n * 4);
  }
  return out;
};

/** What sortPixels needs of an image. */
export const pixelsOf = (image, side) => {
  const [wide, high] = rasterOf(side);
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, wide, high);
  return [context.getImageData(0, 0, wide, high).data, wide, high];
};
