import { addBlocks, addToGallery } from './blockMoves';
import { startUpload } from './uploads';
import { pictureProblem } from './shrink';

/** Where a new block goes: after the one at `position`, or in place of an empty line. */
const gapAt = (doc, position, before = false) => {
  const place = doc.resolve(Math.min(position, doc.content.size));
  if (place.depth === 0) return { from: place.pos, to: place.pos };
  const block = place.node(1);
  const from = place.before(1);
  const to = place.after(1);
  if (block.type.name === 'paragraph' && block.content.size === 0) return { from, to };
  return before ? { from, to: from } : { from: to, to };
};

/**
 * Puts pictures into the text and starts their upload. `point` is where they
 * were dropped, otherwise they go to the cursor. `beside` puts them side by side.
 * Returns what could not be used, as words to show.
 */
export const insertPictures = (editor, postId, files, { point, beside = false } = {}) => {
  const problems = [];
  const usable = [...files].filter((file) => {
    const problem = pictureProblem(file);
    if (problem) problems.push(files.length > 1 ? `${file.name}: ${problem}` : problem);
    return !problem;
  });
  if (usable.length === 0) return problems;

  const { state, view } = editor;
  const pictures = usable.map((file) => ({ type: 'picture', attrs: { upload: startUpload(postId, file) } }));
  const under = point && view.posAtCoords({ left: point.x, top: point.y });
  if (!under) {
    if (!addToGallery(editor, pictures)) {
      addBlocks(editor, beside && pictures.length > 1 ? [{ type: 'gallery', content: pictures }] : pictures);
    }
    view.focus();
    return problems;
  }

  const place = state.doc.resolve(under.pos);
  const box = place.depth ? view.nodeDOM(place.before(1))?.getBoundingClientRect?.() : null;
  const gap = gapAt(state.doc, under.pos, Boolean(box) && point.y < box.top + box.height / 2);
  const end = gap.from + pictures.length * 2;
  const isLast = gap.to >= state.doc.content.size;
  editor
    .chain()
    .insertContentAt(gap, isLast ? [...pictures, { type: 'paragraph' }] : pictures)
    .setTextSelection(isLast ? end + 1 : end - 1)
    .focus()
    .run();
  return problems;
};
