// The same count as server/utils/postBody.js.
const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu;
const A_MINUTE = 220;

export const wordsIn = (text) => text.match(WORD)?.length ?? 0;
export const minutesFor = (words) => Math.ceil(words / A_MINUTE);

const known = new WeakMap();

/** What the page tells about the text, read once for each version of it. */
export const factsOf = (doc) => {
  if (!known.has(doc)) {
    const text = doc.textBetween(0, doc.content.size, ' ', ' ').replace(/\s+/g, ' ').trim();
    let opening = '';
    let pictures = 0;
    let withoutAlt = 0;
    let unfinished = 0;
    doc.forEach((node) => {
      if (node.type.name === 'paragraph') opening += `${node.textContent} `;
    });
    doc.descendants((node) => {
      const { type, attrs } = node;
      if ((type.name === 'video' && !attrs.id) || (type.name === 'button' && !(attrs.label.trim() && attrs.href))) unfinished += 1;
      if (type.name !== 'picture') return;
      pictures += 1;
      if (!attrs.alt.trim()) withoutAlt += 1;
    });
    known.set(doc, { words: wordsIn(text), first: (opening.replace(/\s+/g, ' ').trim() || text).slice(0, 180), pictures, withoutAlt, unfinished });
  }
  return known.get(doc);
};

export const readingLine = (words) => {
  if (!words) return 'No words yet';
  const minutes = minutesFor(words);
  return `${words.toLocaleString('en')} ${words === 1 ? 'word' : 'words'}, ${minutes} min to read`;
};
