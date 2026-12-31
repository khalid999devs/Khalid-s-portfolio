import { Node, ReactNodeViewRenderer } from '@tiptap/react';
import ButtonView from '../ButtonView';
import { ownMarkup } from '../ownMarkup';

/** A link of its own, drawn as a button. */
export const Button = Node.create({
  name: 'button',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return { label: { default: '', rendered: false }, href: { default: '', rendered: false } };
  },

  parseHTML() {
    return [
      {
        tag: 'p[data-kind="button"]',
        priority: 60,
        getAttrs: (line) => ({ label: line.textContent.trim(), href: line.querySelector('a')?.getAttribute('href') ?? '' }),
      },
    ];
  },

  renderHTML({ node }) {
    const { label, href } = node.attrs;
    return ['p', { 'data-kind': 'button' }, ['a', { href }, label]];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ButtonView, ownMarkup);
  },
});
