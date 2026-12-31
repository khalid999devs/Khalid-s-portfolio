// How many pictures stand on the page before somebody asks for all.
export const FIRST = { phone: 6, wide: 15 };

/**
 * The place of each picture in the gallery. Three fill a block, a large one with
 * two small ones beside it. What is left over stands two by two.
 */
export const spansOf = (count) => {
  if (count === 1) return ['whole'];
  const halves = { 0: 0, 1: 4, 2: 2 }[count % 3];
  return Array.from({ length: count }, (_, i) => {
    if (i >= count - halves) return 'half';
    const block = Math.floor(i / 3);
    return block % 2 ? ['small', 'small-below', 'large-right'][i % 3] : ['large', 'small', 'small'][i % 3];
  });
};
