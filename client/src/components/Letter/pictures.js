// The three reasons, drawn on the grid of the logo. K is bright, A is softer and
// o is the lit part. Each group moves in whole squares. A step is [x, y] or null
// while the group is not there yet.

const bag = [
  '...KKKKK...',
  '...K...K...',
  '...K...K...',
  'KKKKKKKKKKK',
  'KKKKKKKKKKK',
  'KKKKKKKKKKK',
  'AAAAoooAAAA',
  'KKK.ooo.KKK',
  'KKKKKKKKKKK',
  'KKKKKKKKKKK',
  'KKKKKKKKKKK',
];
const blocks = [
  '....ooo....',
  '....ooo....',
  '....ooo....',
  '...........',
  '..KKK.KKK..',
  '..KKK.KKK..',
  '..KKK.KKK..',
  '...........',
  'AAA.AAA.AAA',
  'AAA.AAA.AAA',
  'AAA.AAA.AAA',
];
const hand = [
  '...K.K.....',
  '.K.K.K.K...',
  '.K.K.K.K...',
  '.K.K.K.K...',
  '.KKKKKKK..K',
  '.KKKKKKK.KK',
  '.KKKKKKKKK.',
  '.KKKKKKKK..',
  '..KKKKKK...',
  '...........',
  '...oooo....',
];

const cut = (rows, groupOf) => {
  const groups = new Map();
  rows.forEach((row, y) =>
    [...row].forEach((tone, x) => {
      if (tone === '.') return;
      const group = groupOf(x, y);
      groups.set(group, [...(groups.get(group) ?? []), { x, y, tone }]);
    })
  );
  return [...groups.entries()].map(([id, cells]) => ({ id, cells }));
};

const make = (rows, groupOf, steps, ms) => ({
  width: rows[0].length,
  height: rows.length,
  groups: cut(rows, groupOf).map((group) => ({ ...group, steps: steps[group.id] })),
  ms,
});

const falls = (late) => [...Array(late).fill(null), [0, -3], [0, -2], [0, -1], ...Array(7 - late).fill([0, 0])];
const OPENS = [[0, 0], [0, -1], [0, -2], [0, -2], [0, -2], [0, -1], [0, 0]];

export const PICTURES = {
  role: make(bag, (x, y) => (y < 6 ? 'lid' : 'case'), { lid: OPENS }, 700),
  project: make(
    blocks,
    (x, y) => (y < 3 ? 6 : y < 7 ? 4 + (x > 5) : 1 + Math.floor(x / 4)),
    { 1: falls(0), 2: falls(1), 3: falls(2), 4: falls(3), 5: falls(4), 6: falls(6) },
    900
  ),
  other: make(
    hand,
    (x, y) => (y < 2 ? 'tips' : y < 4 ? 'fingers' : 'palm'),
    {
      tips: [[0, 0], [-1, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [1, 0], [0, 0], [-1, 0], [0, 0]],
      fingers: [[0, 0], [-1, 0], [-1, 0], [-1, 0], [0, 0], [1, 0], [1, 0], [1, 0], [0, 0], [-1, 0], [0, 0]],
    },
    1000
  ),
};
