// The memory of the 22-bit computer: 32 words of 22 bits. That is enough for a
// face, and small enough to travel inside a link.

export const WIDE = 22;
export const HIGH = 32;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const DRAWN = `
......................
.......#..####.#......
.....############.....
....###############...
...#################..
..##################..
..##################..
.####################.
..#####.######.#####..
..###....####....###..
..##......##......##..
..##..............##..
..#...###....###...#..
..#................#..
.##.######..######.##.
.##.#....####....#.##.
.#..#.##.#..#.##.#..#.
.##.#....#..#....#.##.
..#.######..######.#..
..#................#..
..#.......##.......#..
..#................#..
..##....######....##..
...#..............#...
...#....#....#....#...
...##....####....##...
....##..........##....
.....###......###.....
.......########.......
....###.#....#.###....
..######.#..#.######..
.########.##.########.`;

/** The owner of this page in 704 bits. */
export const FACE = Uint8Array.from([...DRAWN.replace(/\s/g, '')], (c) => (c === '#' ? 1 : 0));

export const toText = (bits) => {
  let text = '';
  for (let i = 0; i < bits.length; i += 6) {
    let value = 0;
    for (let k = 0; k < 6; k += 1) value = value * 2 + (bits[i + k] || 0);
    text += ALPHABET[value];
  }
  return text;
};

/** Null for anything that is not a drawing. */
export const fromText = (text) => {
  if (typeof text !== 'string' || text.length !== Math.ceil((WIDE * HIGH) / 6)) return null;
  const bits = new Uint8Array(WIDE * HIGH);
  for (let i = 0; i < text.length; i += 1) {
    const value = ALPHABET.indexOf(text[i]);
    if (value < 0) return null;
    for (let k = 0; k < 6 && i * 6 + k < bits.length; k += 1) bits[i * 6 + k] = (value >> (5 - k)) & 1;
  }
  return bits;
};

export const wordAt = (bits, row) =>
  bits.slice(row * WIDE, (row + 1) * WIDE).reduce((value, bit) => value * 2 + bit, 0);

/** The cells on the straight way from one to another, without the first. A quick stroke skips some. */
export const lineOf = (from, to, wide = WIDE) => {
  const [x, y] = [from % wide, Math.floor(from / wide)];
  const [dx, dy] = [(to % wide) - x, Math.floor(to / wide) - y];
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: steps }, (_, i) => {
    const k = (i + 1) / steps;
    return Math.round(y + dy * k) * wide + Math.round(x + dx * k);
  });
};
