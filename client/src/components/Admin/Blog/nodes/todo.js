import { mergeAttributes, Node, wrappingInputRule } from '@tiptap/react';

/** One line to tick. The box is drawn here, so the text beside it stays plain. */
export const TaskItem = Node.create({
  name: 'taskItem',
  content: 'paragraph block*',
  defining: true,

  addAttributes() {
    return { done: { default: false, keepOnSplit: false, rendered: false } };
  },

  parseHTML() {
    return [
      { tag: 'li', context: 'taskList/', priority: 60, getAttrs: ({ dataset }) => ({ done: dataset.done === 'true' }) },
    ];
  },

  renderHTML({ node }) {
    return ['li', { 'data-done': String(node.attrs.done) }, 0];
  },

  addNodeView() {
    return ({ node: first, editor, getPos }) => {
      let { done } = first.attrs;
      const dom = document.createElement('li');
      const box = document.createElement('input');
      const contentDOM = document.createElement('div');
      box.type = 'checkbox';
      box.contentEditable = 'false';
      box.setAttribute('aria-label', 'Done');
      const show = () => {
        box.checked = done;
        dom.dataset.done = String(done);
      };
      box.addEventListener('change', () => {
        const at = getPos();
        if (editor.isEditable && typeof at === 'number') {
          editor.view.dispatch(editor.state.tr.setNodeAttribute(at, 'done', box.checked));
        }
        show();
      });
      dom.append(box, contentDOM);
      show();
      return {
        dom,
        contentDOM,
        update: (node) => {
          if (node.type !== first.type) return false;
          ({ done } = node.attrs);
          show();
          return true;
        },
        ignoreMutation: ({ target }) => !contentDOM.contains(target),
      };
    };
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => this.editor.commands.splitListItem(this.name),
      Tab: () => this.editor.commands.sinkListItem(this.name),
      'Shift-Tab': () => this.editor.commands.liftListItem(this.name),
    };
  },

  addInputRules() {
    return [
      wrappingInputRule({
        find: /^\s*\[([ xX]?)\]\s$/,
        type: this.type,
        getAttributes: ([, sign]) => ({ done: sign.toLowerCase() === 'x' }),
      }),
    ];
  },
});

export const TaskList = Node.create({
  name: 'taskList',
  group: 'block list',
  content: 'taskItem+',

  parseHTML() {
    return [{ tag: 'ul[data-kind="todo"]', priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['ul', mergeAttributes(HTMLAttributes, { 'data-kind': 'todo' }), 0];
  },
});
