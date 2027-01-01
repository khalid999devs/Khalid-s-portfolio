import { useEffect, useEffectEvent } from 'react';
import { ReactNodeViewRenderer, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder, Selection } from '@tiptap/extensions';
import { addBlocks, duplicateBlock, leaveBlock, moveBlock } from './blockMoves';
import CodeView from './CodeView';
import { ownMarkup } from './ownMarkup';
import PictureNode, { ownPath } from './PictureNode';
import { insertPictures } from './insertPictures';
import { languageKey } from './languages';
import { looksLikeMarkdown, markdownToHtml } from './markdown';
import { Button } from './nodes/button';
import { Callout } from './nodes/callout';
import { codeAttributes } from './nodes/code';
import { Fold, FoldTitle } from './nodes/fold';
import { Gallery } from './nodes/gallery';
import { TABLE } from './nodes/table';
import { TaskItem, TaskList } from './nodes/todo';
import { Video } from './nodes/video';
import { cleanPasted } from './paste';
import { Slash } from './slash';
import { startCopy } from './uploads';
import { videoFrom } from '../../../utils/youtube';

const OWN_WAYS = {
  // Letters typed behind a link are not part of it.
  link: { inclusive: false },
  codeBlock: {
    addAttributes() {
      return { ...this.parent(), ...codeAttributes };
    },
    addNodeView: () => ReactNodeViewRenderer(CodeView, ownMarkup),
  },
};

const Basics = StarterKit.extend({
  addExtensions() {
    return this.parent().map((extension) =>
      OWN_WAYS[extension.name] ? extension.extend(OWN_WAYS[extension.name]) : extension
    );
  },
});

/** The focus command waits for the next frame, and letters typed until then would go elsewhere. */
export const landIn = (editor, position) => {
  editor.commands.setTextSelection(position);
  editor.view.focus();
};

/** What VS Code says it copied: a language, or nothing when it was not VS Code. */
const codeFrom = (data) => {
  if (!data.types.includes('vscode-editor-data')) return null;
  try {
    return languageKey(JSON.parse(data.getData('vscode-editor-data')).mode);
  } catch {
    return '';
  }
};

/** The editor of one post. `onProblem` gets words to show, `onLink` asks for the link field. */
export const usePostEditor = ({ postId, body, bodyVersion, onChange, onReady, onProblem, onLink, onMenu }) => {
  const report = useEffectEvent((problems) => {
    if (problems.length) onProblem(problems.join(' '));
  });
  const changed = useEffectEvent(() => onChange());
  const ready = useEffectEvent((editor) => onReady(editor));
  const link = useEffectEvent(() => onLink());
  const menu = useEffectEvent(() => onMenu());

  const editor = useEditor({
    extensions: [
      Basics.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto'], HTMLAttributes: { target: null, rel: null } },
        dropcursor: { color: '#f5c542', width: 2 },
      }),
      Placeholder.configure({
        includeChildren: true,
        showOnlyCurrent: false,
        placeholder: ({ editor: instance, node, hasAnchor }) => {
          if (node.type.name === 'foldTitle') return 'Title of this part';
          if (instance.isEmpty) return 'Write, or paste what you have. Type / for blocks.';
          return hasAnchor && node.type.name === 'paragraph' && instance.state.selection.$from.depth === 1 ? 'Type / for blocks' : '';
        },
      }),
      Selection.configure({ className: 'is-chosen' }),
      PictureNode,
      Gallery,
      TaskList,
      TaskItem,
      Callout,
      Fold,
      FoldTitle,
      Video,
      Button,
      ...TABLE,
      Slash,
    ],
    content: body,
    editorProps: {
      attributes: { class: 'post-text', 'aria-label': 'Text of the post', role: 'textbox', 'aria-multiline': 'true' },
      transformPastedHTML: (html) =>
        cleanPasted(html, {
          isOwn: (src) => Boolean(ownPath(src)),
          takePicture: (src) => startCopy(postId, src),
        }),
    },
  });

  // Set once the editor is there, because they need it themselves.
  useEffect(() => {
    if (!editor) return undefined;
    const add = (files, point) => report(insertPictures(editor, postId, files, { point }));

    const onPaste = (view, event) => {
      const data = event.clipboardData;
      if (!data) return false;
      const html = data.getData('text/html');
      const files = [...data.files].filter((file) => file.type.startsWith('image/'));
      const words = html && new DOMParser().parseFromString(html, 'text/html').body.textContent.trim();

      // Office programs add a picture of the copied text. Only without words is it meant.
      if (files.length && !words) {
        add(files);
        return true;
      }
      if (editor.isActive('codeBlock') || editor.isActive('picture')) return false;

      const text = data.getData('text/plain');
      const code = codeFrom(data);
      if (code && code !== 'markdown' && text.trim().includes('\n')) {
        editor
          .chain()
          .insertContent({ type: 'codeBlock', attrs: { language: code }, content: [{ type: 'text', text: text.replace(/\r\n?/g, '\n').trimEnd() }] })
          .run();
        return true;
      }
      if ((!html || code !== null) && looksLikeMarkdown(text)) {
        view.pasteHTML(markdownToHtml(text));
        return true;
      }
      const video = videoFrom(text);
      const { $from } = editor.state.selection;
      if (video && $from.parent.type.name === 'paragraph' && $from.parent.content.size === 0 && !editor.isActive('table')) {
        addBlocks(editor, [{ type: 'video', attrs: { id: video } }]);
        return true;
      }
      if (code !== null) {
        view.pasteText(text);
        return true;
      }
      return false;
    };

    const onDrop = (view, event, slice, moved) => {
      const files = [...(event.dataTransfer?.files ?? [])];
      if (moved || files.length === 0) return false;
      event.preventDefault();
      add(files, { x: event.clientX, y: event.clientY });
      return true;
    };

    const onKey = (view, event) => {
      const key = event.key.toLowerCase();
      if (event.altKey && event.shiftKey && (key === 'arrowup' || key === 'arrowdown')) {
        event.preventDefault();
        return moveBlock(editor, key === 'arrowdown') || true;
      }
      if (!(event.metaKey || event.ctrlKey) || !['k', 'd', '/', 'enter'].includes(key)) return false;
      if (key === 'd' && !event.shiftKey) return false;
      event.preventDefault();
      if (key === 'enter') leaveBlock(editor);
      else if (key === 'd') duplicateBlock(editor);
      else if (key === '/') menu();
      else if (!editor.isActive('codeBlock') && !editor.isActive('picture')) link();
      return true;
    };

    editor.setOptions({
      editorProps: { ...editor.options.editorProps, handlePaste: onPaste, handleDrop: onDrop, handleKeyDown: onKey },
    });
    const update = () => changed();
    editor.on('update', update);
    ready(editor);
    return () => editor.off('update', update);
  }, [editor, postId]);

  // Another version of the text: restored, or taken from the server.
  const show = useEffectEvent(() => editor?.commands.setContent(body, { emitUpdate: false }));
  useEffect(() => {
    if (bodyVersion > 0) show();
  }, [bodyVersion]);

  const addPictures = (files, beside) => {
    const problems = insertPictures(editor, postId, files, { beside });
    if (problems.length) onProblem(problems.join(' '));
  };

  return { editor, addPictures };
};
