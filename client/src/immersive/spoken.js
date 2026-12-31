const LONG = 48;

/** The code that stands before a number, as the name of its slider. */
export const codeBefore = (pieces, i) => {
  const text = pieces
    .slice(0, i)
    .map((piece) => (typeof piece === 'string' ? piece : piece.value.toFixed(piece.digits)))
    .join('')
    .replace(/\/\/.*$/gm, '')
    .split(/[;{}]/)
    .pop()
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > LONG ? text.slice(-LONG).replace(/^\S* /, '') : text;
};
