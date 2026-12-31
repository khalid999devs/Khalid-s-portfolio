// The adder of the 22-bit computer: one number plus or minus another.

export const WIDTH = 22;
const SPAN = 2 ** WIDTH;
const MASK = SPAN - 1;
export const MOST = SPAN / 2 - 1;
export const LEAST = -SPAN / 2;

/** The 22 bits as a signed number. */
export const signed = (bits) => (bits > MOST ? bits - SPAN : bits);
export const bitsOf = (number) => number & MASK;
export const bitAt = (bits, i) => (bits >> i) & 1;

/** Minus turns every bit of `b` around and adds one, as the machine does. */
export const add = (a, b, minus = false) => {
  const second = minus ? ~b & MASK : b;
  const whole = a + second + (minus ? 1 : 0);
  const sum = whole & MASK;
  const top = WIDTH - 1;
  return {
    sum,
    carry: whole > MASK,
    zero: sum === 0,
    negative: bitAt(sum, top) === 1,
    overflow: bitAt(a, top) === bitAt(second, top) && bitAt(sum, top) !== bitAt(a, top),
  };
};
