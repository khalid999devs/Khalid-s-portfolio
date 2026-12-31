import { marksOf } from '../../blog/body.js';

const LIST = /^[1-9]\d{0,3}(?:-[1-9]\d{0,3})?(?:,[1-9]\d{0,3}(?:-[1-9]\d{0,3})?){0,19}$/;

/** '2, 4 - 6' as '2,4-6', the way the server wants it. Null when it is no list of lines. */
export const linesFrom = (typed) => {
  const list = typed.replace(/\s+/g, '').replace(/,+$/, '');
  return list === '' || LIST.test(list) ? list : null;
};

/** Marks the lines from `first` to `last`, or takes the marks off when all have one. */
export const toggleLines = (marked, first, last) => {
  const lines = new Set(marksOf(marked).flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, step) => from + step)));
  const chosen = Array.from({ length: last - first + 1 }, (_, step) => first + step);
  const all = chosen.every((line) => lines.has(line));
  chosen.forEach((line) => (all ? lines.delete(line) : lines.add(line)));

  const parts = [];
  for (const line of [...lines].sort((a, b) => a - b)) {
    if (parts.at(-1)?.[1] === line - 1) parts.at(-1)[1] = line;
    else parts.push([line, line]);
  }
  return parts.map(([from, to]) => (from === to ? from : `${from}-${to}`)).join(',');
};
