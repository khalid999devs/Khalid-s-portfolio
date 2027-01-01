import { KIND, VERTEX } from './shaders.js';

// The code view shows the function that draws a scene, cut out of the shader
// that is running. Its numbers become uniforms, so a drag costs no compile.

const NAMES = Object.keys(KIND);
export const SLOTS = 128; // numbers in one function, 32 vec4

const find = (kind) => {
  const head = VERTEX.search(new RegExp(`^vec4 ${NAMES[kind]}\\(`, 'm'));
  let start = head;
  // The comment above it belongs to it.
  for (;;) {
    const before = VERTEX.lastIndexOf('\n', start - 2) + 1;
    if (!VERTEX.startsWith('//', before)) break;
    start = before;
  }
  return [start, VERTEX.indexOf('\n}\n', head) + 2];
};

/** The function as pieces: text, and { at, value, digits } where a number stands. */
export const piecesOf = (kind) => {
  const [start, end] = find(kind);
  const pieces = [];
  let at = 0;
  const text = (more) => {
    if (typeof pieces.at(-1) === 'string') pieces[pieces.length - 1] += more;
    else pieces.push(more);
  };
  VERTEX.slice(start, end)
    .split('\n')
    .forEach((line, i) => {
      if (i) text('\n');
      const note = line.indexOf('//');
      const code = note < 0 ? line : line.slice(0, note);
      if (code.trim().startsWith('const')) text(line);
      else {
        code.split(/(\b\d+\.\d+\b)/).forEach((part, k) => {
          if (k % 2) {
            pieces.push({ at, value: Number(part), digits: part.split('.')[1].length });
            at += 1;
          } else if (part) text(part);
        });
        if (note >= 0) text(line.slice(note));
      }
    });
  return pieces;
};

export const numbersOf = (kind) => piecesOf(kind).filter((piece) => typeof piece !== 'string').map((n) => n.value);

/**
 * The shader for a page that only shows `kinds`. A graphics card builds it at
 * the first picture and stops the whole browser for as long as that takes, so
 * nothing is in it that is not needed.
 */
export const sourceWith = (kinds) => {
  const source = NAMES.reduce((text, _, kind) => {
    if (kind === KIND.sky || kinds.includes(kind)) return text; // the sky is drawn for an unknown scene
    const own = VERTEX.slice(...find(kind));
    return text.replace(own, () => `${own.match(/^vec4 .*\{$/m)[0]} return vec4(0.0); }`);
  }, VERTEX);
  if (kinds.length > 1) return source;
  // One scene alone never turns into another.
  return source
    .replace('uniform ivec2 uKind;', `const ivec2 uKind = ivec2(${kinds[0]});`)
    .replace('uniform float uMix;', 'const float uMix = 0.0;');
};

/** The shader of one scene that reads its numbers from uEdit. */
export const sourceOf = (open) =>
  sourceWith([open])
    .replace(VERTEX.slice(...find(open)), () =>
      piecesOf(open).map((piece) => (typeof piece === 'string' ? piece : `uEdit[${piece.at >> 2}][${piece.at & 3}]`)).join('')
    )
    .replace('out float vLight;', `uniform vec4 uEdit[${SLOTS / 4}];\nout float vLight;`);

// A changed scene as a link: its name and the numbers that differ from the file.
const MARK = '#code=';
export const LIMIT = 100000;

export const toLink = (kind, numbers) => {
  const own = numbersOf(kind);
  const changed = numbers.flatMap((value, i) => (value === own[i] ? [] : [`${i}:${Number(value.toFixed(4))}`]));
  return `${MARK}${NAMES[kind]}~${changed.join('~')}`;
};

/** { kind, numbers } of such a link, or null when it is anything else. */
export const fromLink = (hash) => {
  if (!hash.startsWith(MARK)) return null;
  const [name, ...changed] = hash.slice(MARK.length).split('~');
  const kind = NAMES.indexOf(name);
  if (kind < 0) return null;
  const numbers = numbersOf(kind);
  changed.forEach((pair) => {
    const [i, value] = pair.split(':').map(Number);
    if (i in numbers && Number.isFinite(value) && Math.abs(value) <= LIMIT) numbers[i] = value;
  });
  return { kind, numbers };
};
