// KA on a grid of 11 by 7. K is bright, A is softer, one square is lit.
// scripts/build-icons.mjs draws the icons from the same rows.
export const WIDTH = 11;
export const HEIGHT = 7;
export const TONES = { K: '#ffffff', A: '#b9b9be', o: '#f5c542' };

const ROWS = [
  'K...K...A..',
  'K..K...A.A.',
  'K.K....A.A.',
  'KK....A...A',
  'K.K...AAoAA',
  'K..K..A...A',
  'K...K.A...A',
];

export const CELLS = ROWS.flatMap((row, y) =>
  [...row].flatMap((tone, x) => (tone === '.' ? [] : [{ x, y, tone }]))
);
