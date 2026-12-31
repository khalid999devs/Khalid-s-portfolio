import { mergeAttributes, Node, ReactNodeViewRenderer } from '@tiptap/react';
import { serverOrigin } from '../../../axios/requests';
import PictureView from './PictureView';
import { ownMarkup } from './ownMarkup';

const STORED = /^\/?(uploads\/posts\/\d+\/postPicture_[0-9a-f]{32}\.[a-z]+)$/;

/** The stored path behind an address, if the picture is one of the blog's own. */
export const ownPath = (src) => STORED.exec(String(src ?? '').replace(serverOrigin, ''))?.[1] ?? null;

const attributesOf = (image) => {
  const src = ownPath(image?.getAttribute('src'));
  if (!src) return false;
  return {
    src,
    alt: image.getAttribute('alt') ?? '',
    width: Number(image.getAttribute('width')) || null,
    height: Number(image.getAttribute('height')) || null,
  };
};

const noCaption = () => document.createElement('figcaption');
const captionOf = (figure) => figure.querySelector('figcaption') ?? noCaption();

/**
 * A picture with its caption. `upload` stands for one that is not on the server
 * yet, see uploads.js, and is never part of a saved text.
 */
const PictureNode = Node.create({
  name: 'picture',
  group: 'block',
  content: 'text*',
  marks: '',
  draggable: true,
  isolating: true,
  defining: true,

  addAttributes() {
    const plain = (fallback) => ({ default: fallback, rendered: false });
    return { src: plain(null), alt: plain(''), width: plain(null), height: plain(null), upload: plain(null), wide: plain(false) };
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-job]',
        getAttrs: ({ dataset }) => ({ upload: dataset.job, alt: dataset.alt ?? '' }),
        contentElement: captionOf,
      },
      {
        tag: 'figure',
        getAttrs: (figure) => {
          const attributes = attributesOf(figure.querySelector('img'));
          return attributes && { ...attributes, wide: figure.dataset.size === 'wide' };
        },
        contentElement: captionOf,
      },
      { tag: 'img[src]', getAttrs: attributesOf, contentElement: noCaption },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { src, alt, width, height, upload, wide } = node.attrs;
    if (!src) return ['figure', { 'data-upload': upload ?? '' }, ['figcaption', 0]];
    return ['figure', mergeAttributes(HTMLAttributes, wide ? { 'data-size': 'wide' } : {}), ['img', { src, alt, width, height }], ['figcaption', 0]];
  },

  addNodeView() {
    return ReactNodeViewRenderer(PictureView, ownMarkup);
  },

  addKeyboardShortcuts() {
    const current = () => {
      const { selection } = this.editor.state;
      if (selection.node?.type === this.type) return { node: selection.node, at: selection.from, whole: true };
      const { $from } = selection;
      return $from.parent.type === this.type ? { node: $from.parent, at: $from.before(), whole: false } : null;
    };

    return {
      // On to the text below, from the caption as well as from the picture.
      Enter: () => {
        const picture = current();
        if (!picture) return false;
        const { state } = this.editor;
        const place = state.doc.resolve(picture.at);
        const isBeside = place.parent.type.name === 'gallery';
        const after = isBeside ? place.after() : picture.at + picture.node.nodeSize;
        return this.editor.chain().insertContentAt(after, { type: 'paragraph' }).setTextSelection(after + 1).focus().run();
      },
      // First the caption, then the picture. Never both with one key.
      Backspace: () => {
        const picture = current();
        const { empty, $from } = this.editor.state.selection;
        if (!picture || picture.whole || !empty || $from.parentOffset > 0) return false;
        return this.editor.commands.setNodeSelection(picture.at);
      },
    };
  },
});

export default PictureNode;
