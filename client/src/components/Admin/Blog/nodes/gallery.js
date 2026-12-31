import { Node } from '@tiptap/react';

/** Pictures side by side. One alone is an ordinary picture again when it is saved. */
export const Gallery = Node.create({
  name: 'gallery',
  group: 'block',
  content: 'picture+',

  parseHTML() {
    return [{ tag: 'section[data-kind="pictures"]' }];
  },

  renderHTML() {
    return ['section', { 'data-kind': 'pictures' }, 0];
  },

  addNodeView() {
    return () => {
      const dom = document.createElement('div');
      dom.className = 'pic-row';
      return { dom, contentDOM: dom };
    };
  },
});
