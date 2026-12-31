// The check of the example. Simplified, but it is what decides on the page.

const MONTHS =
  'January February March April May June July August September October November December'.split(' ');

export const inThousands = (million) => Math.round(million * 1000);

/**
 * Compares a sentence with its source. `million` is written with `decimals`
 * digits; the source is in thousands, or its unit is missing.
 */
export const compare = ({ million, decimals, source, unit }) => {
  if (!unit) return { word: 'Review', reason: 'unit' };
  const said = inThousands(million);
  const gap = said - source;
  // Rounding is allowed up to half of the last digit that is shown.
  const room = 1000 / 10 ** decimals / 2;
  if (gap === 0) return { word: 'Verified', reason: 'same', said, gap };
  if (Math.abs(gap) <= room) return { word: 'Verified', reason: 'rounded', said, gap };
  return { word: 'Conflict', reason: 'gap', said, gap };
};

/** Every number and month in an answer has to be known. Returns the first that is not. */
export const unknownIn = (answer, known) => {
  // With its capital, or the word "may" would be a month.
  const month = MONTHS.find((name) => new RegExp(`\\b${name}\\b`).test(answer) && !known.includes(name.toLowerCase()));
  if (month) return month;
  const numbers = answer.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  return numbers.find((n) => !known.includes(n.replace(/,/g, ''))) ?? null;
};
