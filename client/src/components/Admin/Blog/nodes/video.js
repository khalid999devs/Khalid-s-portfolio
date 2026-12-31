import { Node, ReactNodeViewRenderer } from '@tiptap/react';
import { ownMarkup } from '../ownMarkup';
import VideoView from '../VideoView';

/** A YouTube video, known by the eleven characters YouTube gives it. */
export const Video = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return { id: { default: '', rendered: false }, caption: { default: '', rendered: false } };
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-video]',
        priority: 60,
        getAttrs: (figure) => ({ id: figure.dataset.video, caption: figure.textContent.trim() }),
      },
    ];
  },

  renderHTML({ node }) {
    const { id, caption } = node.attrs;
    return ['figure', { 'data-video': id }, ...(caption ? [['figcaption', caption]] : [])];
  },

  addNodeView() {
    return ReactNodeViewRenderer(VideoView, ownMarkup);
  },
});
