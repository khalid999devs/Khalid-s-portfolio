// The picture a chat shows for a link, 1200 by 630. This file only says where
// everything goes and draws the words. scripts/share.mjs puts it together at
// build time and components/Admin/sharePictures.js in the browser of the admin,
// for what was written after the build.
// No imports: the build loads this file in plain Node. `letters` is letters.json.
import { CELLS, TONES } from '../components/Logo/mark.js';

export const WIDTH = 1200;
export const HEIGHT = 630;
/** WhatsApp leaves out a picture that is much bigger. */
export const MOST_BYTES = 300 * 1024;

export const NIGHT = '#0b0b0c';
const LIT = '#f5c542';
const QUIET = '#b9b9be';
const EDGE = 60;

const curved = (text) => String(text ?? '').replaceAll("'", '’').replace(/\s+/g, ' ').trim();

/** Whether every letter can be drawn. Bangla for example has no outline here. */
export const canWrite = (letters, ...texts) =>
  texts.every((text) => [...curved(text)].every((letter) => letter in letters.plain.shapes && letter in letters.loud.shapes));

// Text

// How far the last slanted letter leans out of its place, in em.
const LEAN = { loud: 0.16, plain: 0.02, line: 0 };

const STYLES = {
  loud: { tracking: -0.02, height: 0.98 },
  plain: { tracking: -0.03, height: 1.02 },
  line: { font: 'plain', tracking: -0.008, height: 1.34 },
};

const measure = (letters, style, text) => {
  const { em, shapes, kerning } = letters[STYLES[style].font || style];
  const marks = [...text];
  return marks.reduce((sum, mark, i) => sum + (shapes[mark][0] + (kerning[mark + marks[i + 1]] || 0)) / em + STYLES[style].tracking, 0);
};

/** The lines of a text in this many em, or null when a word is too long for it. */
const wrap = (letters, style, text, room) => {
  const lines = [];
  for (const word of text.split(' ')) {
    if (measure(letters, style, word) > room) return null;
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && measure(letters, style, longer) <= room) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
};

/** Lines of about the same length, without another line for it. */
const balanced = (letters, style, text, room) => {
  const lines = wrap(letters, style, text, room);
  let best = lines;
  for (let less = room * 0.97; less > room * 0.4; less *= 0.97) {
    const next = wrap(letters, style, text, less);
    if (!next || next.length > lines.length) break;
    best = next;
  }
  return best;
};

/** As large as the place allows. Below `least` the end is cut off. */
const fit = (letters, style, text, { width, height, most, least }) => {
  const { height: high } = STYLES[style];
  for (let size = most; size >= least; size -= 1) {
    const room = width / size - LEAN[style];
    const lines = wrap(letters, style, text, room);
    if (lines && lines.length * high * size <= height) return { size, lines: balanced(letters, style, text, room) };
  }
  const rows = Math.max(1, Math.floor(height / (high * least)));
  const room = width / least - LEAN[style];
  // A word without an end is cut as well.
  const words = text.split(' ').map((word) => {
    let part = word;
    while (measure(letters, style, part) > room) part = part.slice(0, -1);
    return part;
  });
  const lines = wrap(letters, style, words.join(' '), room);
  if (lines.length > rows) {
    lines.length = rows;
    let last = lines[rows - 1];
    while (measure(letters, style, `${last}…`) > room) last = last.slice(0, -1);
    lines[rows - 1] = `${last.replace(/[\s,.:;]+$/, '')}…`;
  }
  return { size: least, lines };
};

const written = (letters, style, text, { x, y, size, fill }) => {
  const { em, shapes, kerning } = letters[STYLES[style].font || style];
  const marks = [...text];
  const scale = size / em;
  let at = 0;
  const paths = marks.map((mark, i) => {
    const [wide, path] = shapes[mark];
    const here = at;
    at += wide + (kerning[mark + marks[i + 1]] || 0) + STYLES[style].tracking * em;
    return path && `<path transform="translate(${here.toFixed(1)} 0)" d="${path}"/>`;
  });
  return `<g fill="${fill}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(5)})">${paths.join('')}</g>`;
};

// Dots

/** The same words have the same sky. */
const chance = (seed) => {
  let hash = 0x811c9dc5;
  for (const letter of seed) hash = Math.imul(hash ^ letter.codePointAt(0), 0x01000193);
  return () => {
    hash = (hash + 0x6d2b79f5) | 0;
    let t = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** `quiet`: boxes of words. A star right after one looks like a full stop. */
const sky = (seed, quiet) => {
  const next = chance(seed);
  return Array.from({ length: 280 }, () => {
    const [x, y, far] = [next() * WIDTH, next() * HEIGHT, next()];
    if (quiet.some((box) => x > box.x - 14 && x < box.x + box.width + 14 && y > box.y - 10 && y < box.y + box.height + 10)) return '';
    const size = 1 + far ** 6 * 2.6;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(size / 1.6).toFixed(2)}" fill="#fff" opacity="${(0.16 + far ** 3 * 0.6).toFixed(2)}"/>`;
  }).join('');
};

const logo = (x, y, step) =>
  CELLS.map(
    ({ x: column, y: row, tone }) =>
      `<rect x="${x + column * step}" y="${y + row * step}" width="${step * 0.84}" height="${step * 0.84}" fill="${TONES[tone]}"/>`
  ).join('');

// Places

const inside = ({ width, height }, box) => {
  const scale = Math.min(box.width / width, box.height / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
};

/** Where the pictures go, later ones over earlier ones, and what is left for the words. */
const PLACES = {
  none: () => ({ spots: [], words: { width: WIDTH - 2 * EDGE } }),
  // For a title without outlines here: the cover says it.
  alone: ([picture]) => {
    const size = inside(picture, { width: 800, height: 510 });
    return { spots: [{ x: WIDTH - EDGE - size.width, y: Math.round((HEIGHT - size.height) / 2), ...size }], words: { width: 200 } };
  },
  one: ([picture]) => {
    // A banner would be a thin stripe beside the words.
    if (picture.width / picture.height > 2.1) {
      const size = inside(picture, { width: WIDTH - 2 * EDGE, height: 300 });
      const y = HEIGHT - EDGE - size.height;
      return { spots: [{ x: Math.round((WIDTH - size.width) / 2), y, ...size }], words: { width: 860, bottom: y - 36 } };
    }
    const size = inside(picture, { width: 600, height: 510 });
    const x = WIDTH - EDGE - size.width;
    return { spots: [{ x, y: Math.round((HEIGHT - size.height) / 2), ...size }], words: { width: x - EDGE - 46 } };
  },
  pile: (pictures) => {
    const tall = pictures[0].height > pictures[0].width;
    const [box, dx, dy] = tall ? [{ width: 300, height: 366 }, 122, 66] : [{ width: 424, height: 318 }, 82, 84];
    const spots = pictures.map((picture, i) => ({ ...inside(picture, box), i }));
    const wide = spots[0].width + dx * (spots.length - 1);
    const high = spots[0].height + dy * (spots.length - 1);
    const [x, y] = [WIDTH - EDGE - wide, (HEIGHT - high) / 2];
    return {
      spots: spots.map(({ i, ...size }) => ({ x: Math.round(x + dx * i), y: Math.round(y + dy * i), ...size })),
      words: { width: x - EDGE - 40 },
    };
  },
  grid: (pictures) => {
    const [width, height, gap] = [292, 219, 14];
    const [x, y] = [WIDTH - EDGE - 2 * width - gap, (HEIGHT - 2 * height - gap) / 2];
    return {
      spots: pictures.map((_, i) => ({ x: x + (i % 2) * (width + gap), y: y + Math.floor(i / 2) * (height + gap), width, height })),
      words: { width: x - EDGE - 40 },
    };
  },
  // Without a frame, a part of the night itself.
  open: ([picture]) => {
    const size = inside(picture, { width: 660, height: HEIGHT });
    const x = WIDTH - size.width;
    return { spots: [{ x, y: HEIGHT - size.height, ...size, open: true }], words: { width: Math.max(500, x - EDGE - 20) } };
  },
};

/**
 * `words`: the title, as [style, text] for each part. `line`: one sentence below.
 * `pictures`: the size of each. Returns the drawing below them and their places.
 */
export const card = (letters, { words, line = '', pictures = [], place = pictures.length ? 'one' : 'none' }) => {
  const { spots, words: room } = PLACES[place](pictures);
  const short = room.bottom !== undefined;
  const top = short ? EDGE - 8 : EDGE + 84;
  const bottom = room.bottom ?? HEIGHT - EDGE - 54;
  const parts = words.map(([style, text]) => [style, curved(text)]);

  let said = curved(line) && fit(letters, 'line', curved(line), { width: Math.min(room.width, 620), height: short ? 42 : 122, most: short ? 28 : 30, least: 26 });
  const below = () => (said ? said.lines.length * said.size * STYLES.line.height + 22 : 0);
  // A title of two styles is two short lines of one size.
  const fitAll = () => {
    const height = (bottom - top - below()) / parts.length;
    const all = parts.map(([style, text]) => fit(letters, style, text, { width: room.width - 8, height, most: parts.length > 1 ? 118 : 132, least: 46 }));
    const size = Math.min(...all.map((part) => part.size));
    return parts.length > 1 ? all.map((part) => ({ ...part, size })) : all;
  };
  let fitted = fitAll();
  // A long title says enough and is read more easily when it is larger.
  if (said && fitted.some(({ size }) => size < 60)) {
    said = null;
    fitted = fitAll();
  }

  const high = fitted.reduce((sum, { size, lines }, i) => sum + lines.length * size * STYLES[parts[i][0]].height, 0) + below();
  let y = top + (bottom - top - high) / 2;
  const block = { x: EDGE, y, width: room.width, height: high };
  const drawn = [];
  const put = (style, { size, lines }, fill) =>
    lines.forEach((text) => {
      const step = size * STYLES[style].height;
      drawn.push(written(letters, style, text, { x: EDGE - (style === 'line' ? 0 : size * 0.02), y: y + step * 0.78, size, fill }));
      y += step;
    });
  fitted.forEach((part, i) => put(parts[i][0], part, '#ffffff'));
  if (said) {
    y += 22;
    put('line', said, QUIET);
  }

  const under = HEIGHT - EDGE;
  const name = 'Khalid Ahammed';
  const mark = { x: short ? WIDTH - EDGE - 11 * 8 : EDGE, y: EDGE, width: 11 * 8, height: 7 * 8 };
  const signed = short
    ? ''
    : `<rect x="${EDGE}" y="${under - 18}" width="14" height="14" fill="${LIT}"/>` +
      written(letters, 'line', name, { x: EDGE + 28, y: under - 2, size: 26, fill: '#ffffff' });
  const quiet = [block, mark, { x: EDGE, y: under - 26, width: 230, height: 30 }];

  return {
    svg:
      `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
      `<rect width="100%" height="100%" fill="${NIGHT}"/>${sky(parts.map(([, text]) => text).join(' '), quiet)}` +
      `${logo(mark.x, mark.y, 8)}${drawn.join('')}${signed}</svg>`,
    spots,
  };
};
