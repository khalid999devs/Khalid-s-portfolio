// How a headline of any length breaks into lines and how much room they take.
// No aliases or JSX: the tests load this file in plain Node.
import { roomOf } from '../Text/fit.js';

/** `count` lines whose longest needs the least room. */
export const splitInto = (text, count) => {
  const words = text.split(' ');
  const most = Math.min(count, words.length);
  if (most < 2) return [text];
  const room = new Map();
  const roomBetween = (from, to) => {
    const key = from * 1000 + to;
    if (!room.has(key)) room.set(key, roomOf(words.slice(from, to).join(' ')));
    return room.get(key);
  };
  // best[i]: the first i words, in as many lines as rounds have passed.
  let best = words.map((_, i) => ({ need: roomBetween(0, i + 1), cuts: [] }));
  best.unshift({ need: 0, cuts: [] });
  for (let line = 2; line <= most; line += 1) {
    best = best.map((_, end) => {
      let found = { need: Infinity, cuts: [] };
      for (let cut = line - 1; cut < end; cut += 1) {
        const need = Math.max(best[cut].need, roomBetween(cut, end));
        if (need < found.need) found = { need, cuts: [...best[cut].cuts, cut] };
      }
      return found;
    });
  }
  const cuts = [0, ...best[words.length].cuts, words.length];
  return cuts.slice(1).map((end, i) => words.slice(cuts[i], end).join(' '));
};

const widest = (lines) => Math.max(...lines.map(roomOf));

// Up to this much room, in em, a title takes one, two or three lines.
const STEPS = [6.5, 24, 42];
// A longer line would be small on a phone.
const PHONE = 5.7;
const PHONE_LONG = 7.6;
// A single word longer than this breaks, instead of making the others small.
const LONGEST = 9;

/** Lines for a wide column, each with the lines it becomes on a phone. */
export const headlineOf = (title) => {
  const text = String(title ?? '').replace(/\s+/g, ' ').trim();
  const total = roomOf(text || ' ');
  const step = STEPS.findIndex((most) => total <= most);
  const lines = splitInto(text, step < 0 ? STEPS.length + 1 : step + 1);
  const limit = total > 34 ? PHONE_LONG : PHONE;
  const nested = lines.map((line) => {
    const words = line.split(' ').length;
    for (let count = 1; count < words; count += 1) {
      const parts = splitInto(line, count);
      if (widest(parts) <= limit) return parts;
    }
    return splitInto(line, words);
  });
  return {
    lines: nested,
    wide: Math.max(1, widest(lines)),
    narrow: Math.max(1, Math.min(LONGEST, widest(nested.flat()))),
    rows: { wide: lines.length, narrow: nested.flat().length },
  };
};
