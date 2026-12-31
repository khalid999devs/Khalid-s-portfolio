import { Node, ReactNodeViewRenderer } from '@tiptap/react';
import CalloutView from '../CalloutView';
import { ownMarkup } from '../ownMarkup';

export const CALLOUTS = [
  ['note', 'Note'],
  ['tip', 'Tip'],
  ['warning', 'Warning'],
];

/** A note, a tip or a warning beside the text. */
export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: '(paragraph | bulletList | orderedList | taskList)+',
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: 'note',
        parseHTML: (element) => element.dataset.kind,
        renderHTML: ({ kind }) => ({ 'data-kind': kind }),
      },
    };
  },

  parseHTML() {
    return CALLOUTS.map(([kind]) => ({ tag: `aside[data-kind="${kind}"]` }));
  },

  renderHTML({ HTMLAttributes }) {
    return ['aside', HTMLAttributes, 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView, ownMarkup);
  },
});
