// Advance and left bearing of every glyph of Roxborough CF Italic, in
// hundredths of an em. With them a line is sized to its column before the
// font has loaded, so nothing moves when it arrives.
const TABLE =
  'a54,1 b53,-7 c47,1 d54,1 e47,1 f34,-42 g51,-16 h54,-3 i27,-1 j24,-22 k54,-3 l25,-2 m86,-1 n56,-1 o54,1 p54,-13 q52,1 r41,-1 s40,-4 t32,-1 u56,0 v51,-1 w78,-1 x51,-8 y53,-22 z49,-9 ' +
  "A78,-7 B77,-5 C68,5 D82,-6 E72,-5 F70,-5 G75,5 H89,6 I46,-8 J37,-20 K83,-8 L68,-8 M91,-8 N71,-8 O73,5 P76,-5 Q76,5 R78,-6 S56,-2 T68,6 U79,4 V76,9 W113,9 X74,-8 Y75,15 Z61,-8 " +
  "070,6 141,-8 263,-2 361,-2 461,0 556,-2 662,4 757,-3 861,0 962,11 .21,-3 -34,2 '21,11 ’20,10 &95,2 /37,-15 +40,8 (24,5 )24,-8";

const GLYPHS = Object.fromEntries(
  TABLE.split(' ').map((entry) => {
    const [advance, bearing] = entry.slice(1).split(',').map(Number);
    return [entry[0], { advance, bearing }];
  })
);
// How far the last letter leans out of its box.
const LEANS = Object.fromEntries(
  'b18 d12 f40 h17 i14 j16 k17 l11 r6 t5 x6 z6 C18 E7 F10 G10 H16 I16 J16 K17 M12 N17 T15 U7 V14 W14 X16 Y16 Z15 512 715'
    .split(' ')
    .map((entry) => [entry[0], Number(entry.slice(1))])
);
const SPACE = 20;
const OTHER = 60;
const TRACKING = -3;

/** Width of a line in em. */
export const widthOf = (text) =>
  [...text].reduce(
    (sum, letter) => sum + (letter === ' ' ? SPACE : (GLYPHS[letter]?.advance ?? OTHER)) + TRACKING,
    0
  ) / 100;

/** How far a line moves so that its first letter, not its box, starts at the edge. */
export const shiftOf = (text) => -(GLYPHS[text[0]]?.bearing ?? 0) / 100;

/** The room a line takes from the edge on. */
export const roomOf = (text) =>
  widthOf(text) + shiftOf(text) + (LEANS[text[text.length - 1]] ?? 0) / 100;

/** The two lines that need the least room, or one for a single word. */
export const splitOf = (text) => {
  const words = text.split(/\s+/);
  let best = [text];
  let least = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const room = Math.max(...lines.map(roomOf));
    if (room < least) [best, least] = [lines, room];
  }
  return best;
};
