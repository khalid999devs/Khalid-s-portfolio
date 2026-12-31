// What can be done with a whole block: move it, copy it, delete it, make another
// kind of it. Each works on the block with the cursor, or on the one at `at`.

const HOLDERS = new Set(['doc', 'callout', 'fold', 'gallery']);
const LISTS = new Set(['bulletList', 'orderedList', 'taskList']);

/**
 * The block, or the blocks, the cursor is in: `{ parent, first, last, from, to }`.
 * With `items` a line of a list counts as well. `above` goes that many steps out.
 */
const unitOf = ({ $from, $to }, { items = false, above = 0 } = {}) => {
  const depths = Array.from({ length: $from.sharedDepth($to.pos) + 1 }, (_, depth) => depth).filter((depth) => {
    const { name } = $from.node(depth).type;
    return HOLDERS.has(name) || (items && LISTS.has(name));
  });
  const depth = depths.at(-1 - above);
  if (depth === undefined) return null;
  const first = $from.index(depth);
  const last = Math.max(first, $to.depth === depth ? $to.index(depth) - 1 : $to.index(depth));
  return { parent: $from.node(depth), first, last, from: $from.posAtIndex(first, depth), to: $to.posAtIndex(last + 1, depth) };
};

/** Puts the cursor into the text closest to `position`. */
const land = (editor, position, bias) => {
  const { doc, selection, tr } = editor.state;
  const place = doc.resolve(Math.min(position, doc.content.size));
  editor.view.dispatch(tr.setSelection(selection.constructor.near(place, bias)).scrollIntoView());
  return true;
};

const nodesOf = ({ parent, first, last }) =>
  Array.from({ length: last - first + 1 }, (_, step) => parent.child(first + step));

/** The block the menu talks about. */
export const currentBlock = (state) => unitOf(state.selection);

/** Swaps the neighbour over, so the cursor stays where it is. */
const swap = (state, { parent, first, last, from, to }, down) => {
  const neighbour = parent.maybeChild(down ? last + 1 : first - 1);
  if (!neighbour) return null;
  const index = down ? first : last + 1;
  // The title of a fold-out part stays on top.
  if (neighbour.type.name === 'foldTitle' || parent.child(first).type.name === 'foldTitle') return null;
  if (!parent.canReplaceWith(index, index, neighbour.type)) return null;
  const { tr } = state;
  if (down) tr.delete(to, to + neighbour.nodeSize).insert(from, neighbour);
  else tr.insert(to, neighbour).delete(from - neighbour.nodeSize, from);
  return tr;
};

/** One step up or down. A line of a list first moves inside its list. */
export const moveBlock = (editor, down) => {
  const { state, view } = editor;
  for (let above = 0; ; above += 1) {
    const unit = unitOf(state.selection, { items: true, above });
    if (!unit) return false;
    const tr = swap(state, unit, down);
    if (!tr) continue;
    view.dispatch(tr.scrollIntoView());
    return true;
  }
};

/** Moves the block at `index` of the text in front of the one at `before`. */
export const dropBlock = (editor, index, before) => {
  if (before === index || before === index + 1) return;
  const { doc, tr } = editor.state;
  const start = doc.resolve(0);
  const from = start.posAtIndex(index, 0);
  const node = doc.child(index);
  const target = start.posAtIndex(before, 0);
  tr.insert(target, node);
  tr.delete(tr.mapping.map(from), tr.mapping.map(from) + node.nodeSize);
  editor.view.dispatch(tr);
  editor.commands.setNodeSelection(tr.mapping.slice(1).map(target));
};

export const duplicateBlock = (editor) => {
  const { state, view } = editor;
  const unit = currentBlock(state);
  if (!unit || unit.parent.child(unit.first).type.name === 'foldTitle') return false;
  view.dispatch(state.tr.insert(unit.to, nodesOf(unit)).scrollIntoView());
  const { from } = state.selection;
  const size = unit.to - unit.from;
  return state.selection.node
    ? editor.commands.setNodeSelection(from + size)
    : editor.commands.setTextSelection(from + size);
};

export const deleteBlock = (editor) => {
  const { state, view } = editor;
  let unit = currentBlock(state);
  if (!unit) return false;
  // The last one inside a box takes the box with it.
  const isWhole = unit.first === 0 || (unit.first === 1 && unit.parent.type.name === 'fold');
  if (unit.parent.type.name !== 'doc' && isWhole && unit.last === unit.parent.childCount - 1) {
    unit = unitOf(state.selection, { above: 1 });
  }
  view.dispatch(state.tr.delete(unit.from, unit.to));
  return land(editor, unit.from, 1);
};

// Another kind of block

const TURNS = {
  text: ['paragraph', 'heading', 'bulletList', 'orderedList', 'taskList', 'blockquote', 'codeBlock', 'callout', 'fold'],
  pictures: ['picture', 'gallery'],
};

/** Which kinds the block with the cursor can become: 'text', 'pictures' or nothing. */
export const turnsOf = (state) => {
  const unit = currentBlock(state);
  if (!unit) return '';
  const names = nodesOf(unit).map(({ type }) => type.name);
  return Object.keys(TURNS).find((kind) => names.every((name) => TURNS[kind].includes(name))) ?? '';
};

const pieces = (content, sign) => {
  const lines = [[]];
  content.forEach((node) => {
    if (node.type.name === 'hardBreak') lines.push([]);
    else if (!sign || !node.isText || !node.text.includes(sign)) lines.at(-1).push(node);
    else {
      node.text.split(sign).forEach((words, index) => {
        if (index) lines.push([]);
        if (words) lines.at(-1).push(node.type.schema.text(words));
      });
    }
  });
  return lines;
};

/** A block as lines of text. What has none, such as a picture, stays a block. */
const linesOf = (node) => {
  const { name } = node.type;
  if (name === 'codeBlock') return pieces(node.content, '\n').map((line) => ({ line }));
  if (['paragraph', 'heading', 'foldTitle'].includes(name)) return [{ line: node.content.content }];
  if (!TURNS.text.includes(name) && !['listItem', 'taskItem'].includes(name)) return [{ block: node }];
  return node.content.content.flatMap(linesOf);
};

/** The same list with other signs, its inner lists too. */
const relist = (node, to) => {
  const { nodes } = node.type.schema;
  const item = to === 'taskList' ? nodes.taskItem : nodes.listItem;
  return nodes[to].create(
    null,
    node.content.content.map((entry) =>
      item.create(null, entry.content.content.map((child) => (LISTS.has(child.type.name) ? relist(child, to) : child)))
    )
  );
};

/** Lines as blocks of the kind `to`: `{ type, attrs }`. */
const build = (schema, { type, attrs }, lines) => {
  const { nodes } = schema;
  const paragraphs = () => lines.map((line) => nodes.paragraph.create(null, line));
  if (type === 'paragraph') return paragraphs();
  if (type === 'heading') {
    return lines.map((line) => nodes.heading.create(attrs, line.filter((node) => node.type.name !== 'hardBreak')));
  }
  if (type === 'codeBlock') {
    const text = lines.map((line) => pieces(line).map((part) => part.map((node) => node.text ?? '').join('')).join('\n')).join('\n');
    return [nodes.codeBlock.create(null, text ? schema.text(text) : null)];
  }
  if (LISTS.has(type)) {
    const item = type === 'taskList' ? nodes.taskItem : nodes.listItem;
    return [nodes[type].create(null, paragraphs().map((paragraph) => item.create(null, paragraph)))];
  }
  if (type === 'fold') {
    const [title, ...rest] = paragraphs();
    const words = title.textContent;
    return [nodes.fold.create(null, [nodes.foldTitle.create(null, words ? schema.text(words) : null), ...(rest.length ? rest : [nodes.paragraph.create()])])];
  }
  return [nodes[type].create(attrs, paragraphs())];
};

/** What `sources` become as the kind `to`. */
const turned = (schema, to, sources) => {
  if (to.type === 'gallery' || to.type === 'picture') {
    const pictures = sources.flatMap((node) => (node.type.name === 'gallery' ? node.content.content : [node]));
    return to.type === 'picture' ? pictures : [schema.nodes.gallery.create(null, pictures)];
  }
  if (sources.every(({ type }) => type.name === to.type)) {
    return sources.map((node) => node.type.create({ ...node.attrs, ...to.attrs }, node.content));
  }
  if (LISTS.has(to.type) && sources.every(({ type }) => LISTS.has(type.name))) {
    return sources.map((node) => relist(node, to.type));
  }

  const made = [];
  let lines = [];
  const end = () => {
    if (lines.length) made.push(...build(schema, to, lines));
    lines = [];
  };
  for (const part of sources.flatMap(linesOf)) {
    if (part.line) lines.push(part.line);
    else {
      end();
      made.push(part.block);
    }
  }
  end();
  return made;
};

/**
 * Makes another kind of the block. Inside a box this is the line, or the box
 * itself when the line cannot be that or already is.
 */
export const turnInto = (editor, to) => {
  const { state, view } = editor;
  for (let above = 0; ; above += 1) {
    const unit = unitOf(state.selection, { above });
    if (!unit) return false;
    const sources = nodesOf(unit);
    const made = turned(state.schema, to, sources);
    const isSame = made.length === sources.length && made.every((node, index) => node.eq(sources[index]));
    const fits = sources[0].type.name !== 'foldTitle' && made.every(({ type }) => unit.parent.canReplaceWith(unit.first, unit.last + 1, type));
    if (isSame || !fits) continue;

    view.dispatch(state.tr.replaceWith(unit.from, unit.to, made).scrollIntoView());
    if (made[0].type.name === 'picture') return editor.commands.setNodeSelection(unit.from);
    const size = made.reduce((sum, node) => sum + node.nodeSize, 0);
    // The cursor goes to the end of what it was in.
    return land(editor, unit.from + size - 1, -1);
  }
};

/** A new line below the whole block, the way out of a table, a list or a box. */
export const leaveBlock = (editor) => {
  const { state, view } = editor;
  const { $to, to } = state.selection;
  // A selected card or line is no text, so the cursor stands beside it.
  const after = $to.depth ? $to.after(1) : to;
  view.dispatch(state.tr.insert(after, state.schema.nodes.paragraph.create()));
  return land(editor, after + 1, 1);
};

/** For the last field of a card: Enter goes on in the text below it. */
export const enterLeaves = (editor, getPos) => (event) => {
  if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
  event.preventDefault();
  editor.commands.setNodeSelection(getPos());
  leaveBlock(editor);
  editor.view.focus();
};

/** Puts pictures behind the one with the cursor. False when it is in no row of pictures. */
export const addToGallery = (editor, pictures) => {
  const { state, view } = editor;
  const unit = currentBlock(state);
  if (unit?.parent.type.name !== 'gallery') return false;
  view.dispatch(state.tr.insert(unit.to, pictures.map((picture) => state.schema.nodeFromJSON(picture))));
  return true;
};

/**
 * Puts blocks into the text: in place of an empty line, otherwise below the
 * block with the cursor, in the innermost place that can hold them.
 */
export const addBlocks = (editor, contents) => {
  const { state, view } = editor;
  const made = contents.map((content) => state.schema.nodeFromJSON(content));

  for (let above = 0; ; above += 1) {
    const unit = unitOf(state.selection, { above });
    if (!unit) return false;
    const node = unit.parent.child(unit.last);
    const isEmpty = unit.first === unit.last && node.type.name === 'paragraph' && node.content.size === 0;
    const [from, to] = isEmpty ? [unit.from, unit.to] : [unit.to, unit.to];
    const [start, end] = isEmpty ? [unit.first, unit.last + 1] : [unit.last + 1, unit.last + 1];
    const holds = unit.parent.type.name !== 'gallery' && made.every(({ type }) => unit.parent.canReplaceWith(start, end, type));
    if (!holds) continue;

    const { tr } = state;
    tr.replaceWith(from, to, made);
    const size = made.reduce((sum, one) => sum + one.nodeSize, 0);
    const [first] = made;
    const isPicture = first.type.name === 'picture';
    const isLast = end === unit.parent.childCount;
    // Below the last block there is always a line to go on.
    if (isLast && (isPicture || !made.at(-1).isTextblock)) tr.insert(from + size, state.schema.nodes.paragraph.create());
    view.dispatch(tr.scrollIntoView());
    if (isPicture) return land(editor, from + size + (isLast ? 1 : -1), 1);
    if (first.type.name === 'horizontalRule') return land(editor, from + size, 1);
    if (first.isAtom) return editor.commands.setNodeSelection(from);
    return land(editor, from + (first.isTextblock ? first.nodeSize - 1 : 1), 1);
  }
};
