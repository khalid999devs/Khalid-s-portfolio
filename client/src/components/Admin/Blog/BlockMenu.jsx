import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { MdArrowDownward, MdArrowUpward, MdContentCopy, MdDeleteOutline, MdOutlineImage } from 'react-icons/md';
import { deleteBlock, duplicateBlock, moveBlock, turnInto, turnsOf } from './blockMoves';
import { BLOCKS } from './blocks';
import { useMenuPlace } from './useMenuPlace';

const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

const DEEDS = [
  { id: 'up', name: 'Move up', hint: isMac ? '⌥⇧↑' : 'Alt ⇧ ↑', Icon: MdArrowUpward, act: (editor) => moveBlock(editor, false), stays: true },
  { id: 'down', name: 'Move down', hint: isMac ? '⌥⇧↓' : 'Alt ⇧ ↓', Icon: MdArrowDownward, act: (editor) => moveBlock(editor, true), stays: true },
  { id: 'copy', name: 'Duplicate', hint: isMac ? '⌘⇧D' : 'Ctrl ⇧ D', Icon: MdContentCopy, act: duplicateBlock },
  { id: 'delete', name: 'Delete', Icon: MdDeleteOutline, act: deleteBlock },
];

const TURNS = {
  text: BLOCKS.filter(({ turn, asks }) => turn && !asks),
  pictures: [
    BLOCKS.find(({ id }) => id === 'gallery'),
    { id: 'apart', name: 'One below the other', Icon: MdOutlineImage, turn: { type: 'picture' } },
  ],
};

/** What to do with the block that has the cursor. `anchor` is the button it came from. */
const BlockMenu = ({ editor, anchor, onClose }) => {
  const boxRef = useRef(null);
  const turns = TURNS[turnsOf(editor.state)] ?? [];
  // The handle goes away when its block moves. The menu then stays where it is.
  useMenuPlace(boxRef, () => (anchor.isConnected ? anchor.getBoundingClientRect() : null));

  useEffect(() => {
    boxRef.current.querySelector('button').focus({ preventScroll: true });
    const away = (event) => {
      if (!boxRef.current?.contains(event.target)) onClose();
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [onClose]);

  const leave = () => {
    onClose();
    editor.view.focus();
  };

  const press = (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      event.stopPropagation();
      leave();
    }
    if (!step) return;
    event.preventDefault();
    const buttons = [...boxRef.current.querySelectorAll('button')];
    const at = buttons.indexOf(document.activeElement);
    buttons[(at + step + buttons.length) % buttons.length].focus();
  };

  return (
    <div ref={boxRef} className='choices' role='menu' aria-label='This block' onKeyDown={press}>
      {DEEDS.map(({ id, name, hint, Icon, act, stays }) => (
        <button
          key={id}
          type='button'
          role='menuitem'
          data-danger={id === 'delete' || undefined}
          onClick={() => {
            act(editor);
            if (!stays) leave();
          }}
        >
          <Icon aria-hidden />
          {name}
          {hint && <kbd>{hint}</kbd>}
        </button>
      ))}
      {turns.length > 0 && <p>Turn into</p>}
      {turns.map(({ id, name, Icon, turn }) => (
        <button
          key={id}
          type='button'
          role='menuitem'
          onClick={() => {
            turnInto(editor, turn);
            leave();
          }}
        >
          <Icon aria-hidden />
          {name}
        </button>
      ))}
    </div>
  );
};

BlockMenu.propTypes = {
  editor: PropTypes.object.isRequired,
  anchor: PropTypes.instanceOf(Element).isRequired,
  onClose: PropTypes.func.isRequired,
};

export default BlockMenu;
