import { Extension, InputRule } from '@tiptap/react';
import { addBlocks } from './blockMoves';

// "/" at the start of a word opens the list of blocks. What follows filters it.
// The menu itself is SlashMenu.jsx, this only knows where the sign was typed.

const LONGEST = 24;

/** What stands between the sign and the cursor, or null when that is no search. */
const queryAt = ({ selection, doc }, at) => {
  const { $from, empty, from } = selection;
  if (at === null || !empty || !$from.parent.isTextblock || at < $from.start() || at >= from) return null;
  const typed = doc.textBetween(at, from, '\n', '\n');
  return /^\/(?!\s)[^\n]*$/.test(typed) && typed.length <= LONGEST ? typed.slice(1) : null;
};

export const Slash = Extension.create({
  name: 'slash',
  // Before the lists and the headings, which want the same keys.
  priority: 1000,

  addStorage() {
    return { at: null, typed: null, press: null };
  },

  addInputRules() {
    return [
      new InputRule({
        find: /(?:^|\s)\/$/,
        handler: ({ state, range }) => {
          const { name } = state.selection.$from.parent.type;
          if (name === 'paragraph' && !this.editor.isActive('table')) this.storage.typed = range.to - 1;
          return null;
        },
      }),
    ];
  },

  onTransaction({ transaction }) {
    const { storage } = this;
    if (transaction.docChanged && storage.typed !== null) storage.at = storage.typed;
    else if (storage.at !== null) storage.at = transaction.mapping.map(storage.at);
    if (transaction.docChanged) storage.typed = null;
    if (queryAt(this.editor.state, storage.at) === null) storage.at = null;
  },

  addKeyboardShortcuts() {
    const press = (key) => () => this.storage.press?.(key) ?? false;
    return Object.fromEntries(['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].map((key) => [key, press(key)]));
  },
});

/** `{ at, query }` while somebody is choosing a block, otherwise null. */
export const slashOf = (editor) => {
  const { at } = editor.storage.slash;
  const query = queryAt(editor.state, at);
  return query === null ? null : { at, query };
};

export const onSlashKeys = (editor, listener) => {
  editor.storage.slash.press = listener;
};

export const closeSlash = (editor) => {
  editor.storage.slash.at = null;
  editor.view.dispatch(editor.state.tr);
};

/** Opens the list at the cursor. In the middle of words it starts a line below them. */
export const openSlash = (editor) => {
  const isEmptyLine = () => {
    const { parent } = editor.state.selection.$from;
    return parent.type.name === 'paragraph' && parent.content.size === 0 && !editor.isActive('table');
  };
  if (!isEmptyLine()) addBlocks(editor, [{ type: 'paragraph' }]);
  editor.storage.slash.typed = editor.state.selection.from;
  editor.view.focus();
  editor.view.dispatch(editor.state.tr.insertText('/'));
};
