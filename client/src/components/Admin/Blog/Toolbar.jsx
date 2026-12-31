import { useState } from 'react';
import PropTypes from 'prop-types';
import { useEditorState } from '@tiptap/react';
import {
  MdAdd,
  MdCheck,
  MdClose,
  MdCode,
  MdDragIndicator,
  MdFormatBold,
  MdFormatItalic,
  MdFormatListBulleted,
  MdFormatListNumbered,
  MdFormatQuote,
  MdFormatStrikethrough,
  MdFormatUnderlined,
  MdLink,
  MdLinkOff,
  MdOutlineImage,
  MdRedo,
  MdUndo,
} from 'react-icons/md';
import { linkFrom } from './links';
import { openSlash } from './slash';

const KEY = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl ';

const run = (name, ...values) => (editor) => editor.chain().focus()[name](...values).run();

const GROUPS = [
  [
    { id: 'add', label: 'Add a block', Icon: MdAdd, text: 'Add', hint: '/', act: openSlash },
    { id: 'block', label: 'This block: move, copy, delete, change', Icon: MdDragIndicator, text: 'Block', hint: `${KEY}/` },
  ],
  [
    { id: 'h2', label: 'Heading', text: 'H2', hint: `${KEY}⌥2`, on: ['heading', { level: 2 }], act: run('toggleHeading', { level: 2 }) },
    { id: 'h3', label: 'Small heading', text: 'H3', hint: `${KEY}⌥3`, on: ['heading', { level: 3 }], act: run('toggleHeading', { level: 3 }) },
    { id: 'picture', label: 'Add pictures', Icon: MdOutlineImage },
  ],
  [
    { id: 'bold', label: 'Bold', Icon: MdFormatBold, hint: `${KEY}B`, on: ['bold'], act: run('toggleBold') },
    { id: 'italic', label: 'Italic', Icon: MdFormatItalic, hint: `${KEY}I`, on: ['italic'], act: run('toggleItalic') },
    { id: 'underline', label: 'Underline', Icon: MdFormatUnderlined, hint: `${KEY}U`, on: ['underline'], act: run('toggleUnderline') },
    { id: 'strike', label: 'Strike through', Icon: MdFormatStrikethrough, hint: `${KEY}⇧S`, on: ['strike'], act: run('toggleStrike') },
    { id: 'link', label: 'Link', Icon: MdLink, hint: `${KEY}K`, on: ['link'] },
  ],
  [
    { id: 'bullets', label: 'List', Icon: MdFormatListBulleted, on: ['bulletList'], act: run('toggleBulletList') },
    { id: 'numbers', label: 'Numbered list', Icon: MdFormatListNumbered, on: ['orderedList'], act: run('toggleOrderedList') },
    { id: 'quote', label: 'Quote', Icon: MdFormatQuote, on: ['blockquote'], act: run('toggleBlockquote') },
    { id: 'code', label: 'Code block', Icon: MdCode, on: ['codeBlock'], act: run('toggleCodeBlock') },
  ],
  [
    { id: 'undo', label: 'Undo', Icon: MdUndo, hint: `${KEY}Z`, act: run('undo') },
    { id: 'redo', label: 'Redo', Icon: MdRedo, hint: `${KEY}⇧Z`, act: run('redo') },
  ],
];
const TOOLS = GROUPS.flat();

/** Takes the place of the tools while a link is typed, so nothing covers the text. */
const LinkField = ({ editor, onClose }) => {
  const [current] = useState(() => editor.getAttributes('link').href ?? '');
  const [typed, setTyped] = useState(current.replace(/^mailto:/, ''));
  const [wrong, setWrong] = useState(false);

  const close = () => {
    onClose();
    editor.view.focus();
  };

  const apply = (event) => {
    event.preventDefault();
    const href = linkFrom(typed);
    if (!href) {
      setWrong(true);
      return;
    }
    const { empty } = editor.state.selection;
    const chain = editor.chain().focus();
    if (empty && !current) {
      chain.insertContent([{ type: 'text', text: typed.trim(), marks: [{ type: 'link', attrs: { href } }] }]).run();
    } else {
      chain.extendMarkRange('link').setLink({ href }).run();
    }
    editor.view.focus();
    onClose();
  };

  return (
    <form className='tools-link' onSubmit={apply}>
      <MdLink aria-hidden className='shrink-0 text-xl text-secondary-light' />
      <label className='sr-only' htmlFor='post-link'>Address of the link</label>
      <input
        id='post-link'
        type='text'
        inputMode='url'
        autoComplete='off'
        autoCapitalize='none'
        spellCheck={false}
        autoFocus
        value={typed}
        placeholder='Paste or type a link'
        aria-invalid={wrong}
        aria-describedby={wrong ? 'post-link-wrong' : undefined}
        onChange={(event) => {
          setTyped(event.target.value);
          setWrong(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          close();
        }}
      />
      {wrong && <span id='post-link-wrong' role='alert' className='tools-wrong'>This is not a link</span>}
      {current && (
        <button
          type='button'
          className='tool'
          aria-label='Remove the link'
          title='Remove the link'
          onClick={() => {
            editor.chain().focus().extendMarkRange('link').unsetLink().run();
            onClose();
          }}
        >
          <MdLinkOff aria-hidden />
        </button>
      )}
      <button type='submit' className='tool' aria-label='Set the link' title='Set the link'>
        <MdCheck aria-hidden />
      </button>
      <button type='button' className='tool' aria-label='Cancel' title='Cancel' onClick={close}>
        <MdClose aria-hidden />
      </button>
    </form>
  );
};

LinkField.propTypes = {
  editor: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
};

const Toolbar = ({ editor, onPictures, onMenu, linking, setLinking }) => {
  const now = useEditorState({
    editor,
    selector: ({ editor: instance }) => ({
      on: TOOLS.filter((tool) => tool.on && instance.isActive(...tool.on)).map((tool) => tool.id).join(' '),
      undo: instance.can().undo(),
      redo: instance.can().redo(),
      noLink: instance.isActive('codeBlock') || instance.isActive('picture'),
    }),
  });
  const [stop, setStop] = useState('add');

  if (linking) return <LinkField editor={editor} onClose={() => setLinking(false)} />;

  const active = now.on.split(' ');
  const isOff = (id) =>
    (id === 'undo' && !now.undo) || (id === 'redo' && !now.redo) || (id === 'link' && now.noLink);

  // One stop for the Tab key, the arrows go from tool to tool.
  const move = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step || event.target.tagName !== 'BUTTON') return;
    event.preventDefault();
    const buttons = [...event.currentTarget.querySelectorAll('button:not(:disabled)')];
    const at = buttons.indexOf(event.target);
    buttons[(at + step + buttons.length) % buttons.length].focus();
  };

  const press = (tool, button) => {
    if (tool.id === 'link') setLinking(true);
    else if (tool.id === 'picture') onPictures();
    else if (tool.id === 'block') onMenu(button);
    else tool.act(editor);
  };

  return (
    <div className='tools' role='toolbar' aria-label='Text tools' onKeyDown={move}>
      {GROUPS.map((group) => (
        <div className='tools-group' key={group[0].id}>
          {group.map((tool) => {
            const { id, label, hint, Icon, text } = tool;
            return (
              <button
                key={id}
                type='button'
                className={Icon && text ? 'tool is-named' : 'tool'}
                data-menu={id === 'block' || undefined}
                tabIndex={stop === id ? 0 : -1}
                aria-label={label}
                aria-pressed={tool.on ? active.includes(id) : undefined}
                title={hint ? `${label}  ${hint}` : label}
                disabled={isOff(id)}
                onFocus={() => setStop(id)}
                // Keeps the selection while the button is pressed.
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => press(tool, event.currentTarget)}
              >
                {Icon && <Icon aria-hidden />}
                {text && <span>{text}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
};

Toolbar.propTypes = {
  editor: PropTypes.object.isRequired,
  onPictures: PropTypes.func.isRequired,
  onMenu: PropTypes.func.isRequired,
  linking: PropTypes.bool.isRequired,
  setLinking: PropTypes.func.isRequired,
};

export default Toolbar;
