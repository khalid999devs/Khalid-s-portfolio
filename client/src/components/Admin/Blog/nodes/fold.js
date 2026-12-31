import { Node } from '@tiptap/react';

const wrapper = (name) => () => {
  const dom = document.createElement('div');
  dom.className = name;
  return { dom, contentDOM: dom };
};

/** The line that is always there. */
export const FoldTitle = Node.create({
  name: 'foldTitle',
  content: 'text*',
  marks: '',
  defining: true,

  parseHTML() {
    return [{ tag: 'summary' }];
  },

  renderHTML() {
    return ['summary', 0];
  },

  addNodeView() {
    return wrapper('fold-title');
  },

  addKeyboardShortcuts() {
    const title = () => {
      const { $from, empty } = this.editor.state.selection;
      return $from.parent.type === this.type ? { $from, empty } : null;
    };
    return {
      Enter: () => {
        const here = title();
        return Boolean(here) && this.editor.commands.setTextSelection(here.$from.after() + 1);
      },
      // The part opens up, its text stays.
      Backspace: () => {
        const here = title();
        if (!here?.empty || here.$from.parentOffset > 0) return false;
        const { state, view } = this.editor;
        const fold = here.$from.node(-1);
        const at = here.$from.before(-1);
        const text = state.schema.nodes.paragraph.create(null, here.$from.parent.content);
        const rest = fold.content.cut(here.$from.parent.nodeSize);
        view.dispatch(state.tr.replaceWith(at, at + fold.nodeSize, rest.addToStart(text)));
        return this.editor.commands.setTextSelection(at + 1);
      },
    };
  },
});

/** A part that is closed on the page until somebody opens it. Here it is always open. */
export const Fold = Node.create({
  name: 'fold',
  group: 'block',
  content: 'foldTitle (paragraph | bulletList | orderedList | taskList | codeBlock | picture | video | blockquote)+',
  defining: true,

  parseHTML() {
    return [{ tag: 'details' }];
  },

  renderHTML() {
    return ['details', 0];
  },

  addNodeView() {
    return wrapper('fold');
  },
});
