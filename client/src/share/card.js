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

const NIGHT = '#0b0b0c';
const QUIET = '#b9b9be';
const EDGE = 60;
const NAME = 'Khalid Ahammed';

/** Letters and digits stay whatever they are. A sign without an outline, an emoji for example, is left out. */
const curved = (letters, text) =>
  [...String(text ?? '').normalize('NFC').replaceAll("'", '’')]
    .map((mark) => (/[\p{L}\p{M}\p{N}]/u.test(mark) || (Object.hasOwn(letters.plain.shapes, mark) && Object.hasOwn(letters.loud.shapes, mark)) ? mark : ' '))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

/** Whether the text can be drawn. Bangla for example has no outline here. */
export const canWrite = (letters, text) => {
  const marks = [...curved(letters, text)];
  return marks.length > 0 && marks.every((mark) => Object.hasOwn(letters.plain.shapes, mark) && Object.hasOwn(letters.loud.shapes, mark));
};

const INSTEAD = {
  post: [['plain', 'What I'], ['loud', 'found out']],
  project: [['plain', 'Here’s what'], ['loud', 'I’ve built']],
  lab: [['loud', 'Coding Lab']],
};

/** What to draw for a post, a project or a thing of the lab. A title without outlines is left to the cover or its section. */
export const drawingOf = (letters, { kind, title, line, cover }) => {
  if (canWrite(letters, title)) return { words: [['loud', title]], line: canWrite(letters, line) ? line : '' };
  return cover ? { place: 'alone', words: [] } : { words: INSTEAD[kind] };
};

// Text

const STYLES = {
  loud: { tracking: -0.02, height: 0.98, capital: 0.7 },
  plain: { tracking: -0.03, height: 1.02, capital: 0.715 },
  line: { font: 'plain', tracking: -0.008, height: 1.34, capital: 0.715 },
};
/** In em. A swash hangs into the edge for the most part: the letter would look moved to the right without it. */
const shifted = (from) => (from > -0.06 ? from : -0.06 + (from + 0.06) * 0.3);

const sides = new WeakMap();
/** From where to where a letter is drawn. Slanted ones leave their place. */
const sidesOf = (shape) => {
  if (!sides.has(shape)) {
    const across = (shape[1]?.match(/-?[\d.]+/g) || []).filter((_, i) => i % 2 === 0).map(Number);
    sides.set(shape, across.length ? [Math.min(...across), Math.max(...across)] : null);
  }
  return sides.get(shape);
};

/** In em: how far the next letter would start, and the first and last point of ink. */
const measure = (letters, style, text) => {
  const { em, shapes, kerning } = letters[STYLES[style].font || style];
  const marks = [...text];
  let [at, from, to] = [0, Infinity, 0];
  marks.forEach((mark, i) => {
    const ink = sidesOf(shapes[mark]);
    if (ink) [from, to] = [Math.min(from, at + ink[0] / em), Math.max(to, at + ink[1] / em)];
    at += (shapes[mark][0] + (kerning[mark + marks[i + 1]] || 0)) / em + STYLES[style].tracking;
  });
  return { next: at, from: Number.isFinite(from) ? from : 0, to };
};

const wide = (letters, style, text) => {
  const { from, to } = measure(letters, style, text);
  return to - shifted(from);
};

/** The lines of a text in this many em, or null when a word is too long for it. */
const wrap = (letters, style, words, room) => {
  const lines = [];
  for (const word of words) {
    if (wide(letters, style, word) > room) return null;
    const last = lines.at(-1);
    const longer = last?.endsWith('-') ? last + word : `${last} ${word}`;
    if (lines.length && wide(letters, style, longer) <= room) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
};

/** Lines of about the same length, without another line for it. */
const balanced = (letters, style, words, room) => {
  const lines = wrap(letters, style, words, room);
  let best = lines;
  for (let less = room * 0.97; less > room * 0.4; less *= 0.97) {
    const next = wrap(letters, style, words, less);
    if (!next || next.length > lines.length) break;
    best = next;
  }
  return best;
};

/** As large as the place allows, or null. */
const fit = (letters, style, words, { width, height, most, least }) => {
  for (let size = most; size >= least; size -= 1) {
    const lines = wrap(letters, style, words, width / size);
    if (lines && lines.length * STYLES[style].height * size <= height) return { size, lines: balanced(letters, style, words, width / size) };
  }
  return null;
};

/** Small, and the end is cut off. */
const cut = (letters, style, words, { width, height, least }) => {
  const rows = Math.max(1, Math.floor(height / (STYLES[style].height * least)));
  const room = width / least;
  const shorter = (text, end = '') => {
    let part = text;
    while (wide(letters, style, part + end) > room) part = part.slice(0, -1);
    return part;
  };
  const lines = wrap(letters, style, words.map((word) => shorter(word)), room);
  if (lines.length > rows) {
    lines.length = rows;
    lines[rows - 1] = `${shorter(lines[rows - 1], '…').replace(/[\s,.:;]+$/, '')}…`;
  }
  return { size: least, lines };
};

const MOST = 124;
const LEAST = 46;
// Below this a name with hyphens may go on in the next line.
const SMALL = 60;

const fitted = (letters, style, text, place) => {
  const words = text.split(' ');
  const whole = fit(letters, style, words, place);
  if (whole?.size >= SMALL) return whole;
  const pieces = text.split(/ |(?<=\p{L}-)(?=\p{L})/u);
  const two = fit(letters, style, pieces, { ...place, height: Math.min(place.height, 2 * MOST), least: SMALL });
  if (two?.lines.length === 2) return two;
  return [whole, fit(letters, style, pieces, place)].filter(Boolean).sort((a, b) => b.size - a.size)[0] || cut(letters, style, words, place);
};

const written = (letters, style, text, { x, y, size, fill }) => {
  const { em, shapes, kerning } = letters[STYLES[style].font || style];
  const marks = [...text];
  const scale = size / em;
  let at = 0;
  const paths = marks.map((mark, i) => {
    const [advance, path] = shapes[mark];
    const here = at;
    at += advance + (kerning[mark + marks[i + 1]] || 0) + STYLES[style].tracking * em;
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
  return Array.from({ length: 200 }, () => {
    const [x, y, far] = [next() * WIDTH, next() * HEIGHT, next()];
    if (quiet.some((box) => x > box.x - 14 && x < box.x + box.width + 14 && y > box.y - 10 && y < box.y + box.height + 10)) return '';
    const size = 1 + far ** 6 * 1.8;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(size / 1.6).toFixed(2)}" fill="#fff" opacity="${(0.12 + far ** 3 * 0.5).toFixed(2)}"/>`;
  }).join('');
};

const logo = (x, y, step) =>
  CELLS.map(
    ({ x: column, y: row, tone }) =>
      `<rect x="${x + column * step}" y="${y + row * step}" width="${step * 0.84}" height="${step * 0.84}" fill="${TONES[tone]}"/>`
  ).join('');

// The logo and the name in one line.
const STEP = 4;
const SIGNED = { width: 11 * STEP + 16 + 204, height: 7 * STEP, size: 28 };
const signature = (letters, bottom) => {
  const top = bottom - SIGNED.height;
  const baseline = top + (SIGNED.height + SIGNED.size * STYLES.line.capital) / 2;
  return logo(EDGE, top, STEP) + written(letters, 'line', NAME, { x: EDGE + 11 * STEP + 16, y: baseline - 0.5, size: SIGNED.size, fill: '#ffffff' });
};

// Places

const inside = ({ width, height }, box) => {
  const scale = Math.min(box.width / width, box.height / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
};
const middle = (height) => Math.round((HEIGHT - height) / 2);

// The words start at the top of a picture and the signature ends at its bottom.
const FRAME = { top: 90, bottom: HEIGHT - 90 };
const around = ({ y, height }) => (height > FRAME.bottom - FRAME.top ? { top: y, bottom: y + height } : FRAME);

// A few pictures of a section: the room of a single cover, divided evenly.
const TILES = { width: 600, height: FRAME.bottom - FRAME.top, gap: 12 };
/** Where each stands, for this many of this shape. Beside a large one two small ones have its height. */
const tilesFor = (count, shape) => {
  const { width: most, height: high, gap } = TILES;
  const half = (most - gap) / 2;
  if (count === 2 || (count > 3 && shape > 1)) {
    const width = Math.min(half, (count > 2 ? (high - gap) / 2 : high) * shape);
    const height = width / shape;
    return [[0, 0], [1, 0], [0, 1], [1, 1]].slice(0, count).map(([x, y]) => ({ x: x * (width + gap), y: y * (height + gap), width, height }));
  }
  const height = Math.min(high, (most - gap + (gap * shape) / 2) / (1.5 * shape));
  const small = { width: ((height - gap) / 2) * shape, height: (height - gap) / 2 };
  const x = height * shape + gap;
  return [{ x: 0, y: 0, width: height * shape, height }, { x, y: 0, ...small }, { x, y: small.height + gap, ...small }];
};

/** Where the pictures go and what is left for the words. */
const PLACES = {
  none: () => ({ spots: [], frame: FRAME, width: WIDTH - 2 * EDGE, line: 720, stars: true }),
  // For a title without outlines here: the cover says it.
  alone: ([picture]) => {
    const size = inside(picture, { width: 760, height: HEIGHT - 2 * EDGE });
    const spot = { x: WIDTH - EDGE - size.width, y: middle(size.height), ...size };
    return { spots: [spot], frame: around(spot), width: 200 };
  },
  one: ([picture]) => {
    // A banner would be a thin stripe beside the words.
    if (picture.width / picture.height > 2.1) {
      const size = inside(picture, { width: WIDTH - 2 * EDGE, height: 290 });
      const end = HEIGHT - EDGE - SIGNED.height - 36;
      const spot = { x: EDGE, y: end - size.height, ...size };
      return { spots: [spot], frame: { top: EDGE, bottom: HEIGHT - EDGE }, width: WIDTH - 2 * EDGE, end: spot.y - 36 };
    }
    const size = inside(picture, { width: 600, height: HEIGHT - 2 * EDGE });
    const spot = { x: WIDTH - EDGE - size.width, y: middle(size.height), ...size };
    return { spots: [spot], frame: around(spot), width: spot.x - EDGE - 40 };
  },
  tiles: (pictures) => {
    if (pictures.length < 2) return PLACES[pictures.length ? 'one' : 'none'](pictures);
    const shapes = pictures.map(({ width, height }) => width / height);
    // That of most of them.
    const shape = Math.min(1.6, Math.max(0.7, shapes.toSorted((a, b) => a - b)[shapes.length >> 1]));
    const tiles = tilesFor(pictures.length, shape);
    const right = Math.max(...tiles.map(({ x, width }) => x + width));
    const low = Math.max(...tiles.map(({ y, height }) => y + height));
    const [left, top] = [WIDTH - EDGE - right, (HEIGHT - low) / 2];
    const spots = tiles.map(({ x, y, width, height }, i) => ({
      x: Math.round(left + x), y: Math.round(top + y), width: Math.round(width), height: Math.round(height),
      // One of another shape is shown whole instead of cut.
      whole: Math.abs(shapes[i] / shape - 1) > 0.12,
    }));
    return { spots, frame: FRAME, width: left - EDGE - 40 };
  },
  // Without a frame, a part of the night itself.
  open: ([picture]) => {
    const size = inside(picture, { width: 660, height: HEIGHT - 30 });
    const x = WIDTH - size.width;
    return { spots: [{ x, y: HEIGHT - size.height, ...size, open: true }], frame: FRAME, width: Math.max(480, x - EDGE - 20), line: 456, stars: true };
  },
};

const GAP = 28;

/** A text, then the same without its last sentence, and so on. */
const openings = (text) => {
  const sentences = text.split(/(?<=[.!?…]) /);
  return text ? sentences.map((_, i) => sentences.slice(0, sentences.length - i).join(' ')) : [];
};

/**
 * `words`: the title, as [style, text] for each part. `line`: a text below, as
 * many of its sentences as fit in two lines. `pictures`: the size of each.
 * Returns the drawing below them and their places.
 */
export const card = (letters, { words, line = '', pictures = [], place = pictures.length ? 'one' : 'none' }) => {
  const { spots, frame, width, stars, line: most = 480, end = frame.bottom - SIGNED.height - 40 } = PLACES[place](pictures);
  const parts = words.map(([style, text]) => [style, curved(letters, text)]);

  const sentence = curved(letters, line);
  const room = { width: Math.min(width, most), height: 2 * 30 * STYLES.line.height, most: 30, least: 27 };
  let said = null;
  for (const text of openings(sentence)) said ||= fit(letters, 'line', text.split(' '), room);
  // A title of two styles is two short lines of one size.
  const titled = () => {
    const below = said ? said.lines.length * said.size * STYLES.line.height + 2 * GAP : 0;
    const all = parts.map(([style, text]) => fitted(letters, style, text, { width, height: (end - frame.top - below) / parts.length, most: MOST, least: LEAST }));
    const size = Math.min(...all.map((part) => part.size));
    return parts.length > 1 ? all.map((part) => ({ ...part, size })) : all;
  };
  let title = titled();
  // A long title says enough and is read more easily when it is larger.
  if (said && title.some(({ size }) => size < SMALL)) {
    said = null;
    title = titled();
  }

  const drawn = [];
  const quiet = [{ x: EDGE, y: frame.bottom - SIGNED.height, ...SIGNED }];
  let y = frame.top;
  const put = (style, { size, lines }, fill) =>
    lines.forEach((text) => {
      const { from, to } = measure(letters, style, text);
      // The top of the first capital is the top of the frame.
      const baseline = drawn.length ? y + size * STYLES[style].height : y + size * STYLES[style].capital;
            drawn.push(written(letters, style, text, { x: EDGE - shifted(from) * size, y: baseline, size, fill }));
      quiet.push({ x: EDGE, y: baseline - size * 0.8, width: to * size, height: size });
      y = baseline;
    });
  title.forEach((part, i) => put(parts[i][0], part, '#ffffff'));
  if (said) {
    // Room for the tail of a letter like the p.
    y += GAP;
    put('line', said, QUIET);
  }

  return {
    svg:
      `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
      `<rect width="100%" height="100%" fill="${NIGHT}"/>${stars ? sky(parts.map(([, text]) => text).join(' '), quiet) : ''}` +
      `${drawn.join('')}${signature(letters, frame.bottom)}</svg>`,
    spots,
  };
};
