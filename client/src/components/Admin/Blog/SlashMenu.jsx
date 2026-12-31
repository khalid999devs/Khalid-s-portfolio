import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useEditorState } from '@tiptap/react';
import { addBlocks } from './blockMoves';
import { findBlocks } from './blocks';
import { closeSlash, onSlashKeys, slashOf } from './slash';
import { useMenuPlace } from './useMenuPlace';

/** The list itself. The cursor stays in the text, the arrows choose here. */
const Found = ({ editor, found, at, query, onAsk }) => {
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);

  useMenuPlace(boxRef, () => {
    const place = editor.view.coordsAtPos(at);
    return { left: place.left, top: place.top, bottom: place.bottom };
  });

  const choose = ({ asks, content }) => {
    editor.view.dispatch(editor.state.tr.delete(at, at + 1 + query.length));
    if (asks) onAsk(asks);
    else addBlocks(editor, [content]);
    if (!content?.type || !['video', 'button'].includes(content.type)) editor.view.focus();
  };

  useEffect(() => {
    onSlashKeys(editor, (key) => {
      if (key === 'Escape') {
        if (!query) editor.view.dispatch(editor.state.tr.delete(at, at + 1));
        closeSlash(editor);
      } else if (key === 'Enter' || key === 'Tab') choose(found[active]);
      else {
        const next = (active + (key === 'ArrowDown' ? 1 : -1) + found.length) % found.length;
        setActive(next);
        boxRef.current.children[next].scrollIntoView({ block: 'nearest' });
      }
      return true;
    });
    return () => onSlashKeys(editor, null);
  });

  useEffect(() => {
    const element = editor.view.dom;
    element.setAttribute('aria-controls', 'block-list');
    element.setAttribute('aria-activedescendant', `block-${found[active].id}`);
    return () => {
      element.removeAttribute('aria-controls');
      element.removeAttribute('aria-activedescendant');
    };
  }, [editor, found, active]);

  return (
    <div ref={boxRef} id='block-list' className='choices' role='listbox' aria-label='Blocks'>
      {found.map((block, index) => (
        <button
          key={block.id}
          id={`block-${block.id}`}
          type='button'
          role='option'
          tabIndex={-1}
          aria-selected={index === active}
          onMouseDown={(event) => event.preventDefault()}
          onPointerMove={() => setActive(index)}
          onClick={() => choose(block)}
        >
          <block.Icon aria-hidden />
          {block.name}
        </button>
      ))}
    </div>
  );
};

Found.propTypes = {
  editor: PropTypes.object.isRequired,
  found: PropTypes.array.isRequired,
  at: PropTypes.number.isRequired,
  query: PropTypes.string.isRequired,
  onAsk: PropTypes.func.isRequired,
};

const SlashMenu = ({ editor, onAsk }) => {
  const open = useEditorState({ editor, selector: ({ editor: instance }) => slashOf(instance) });
  const found = open ? findBlocks(open.query) : [];

  if (!found.length) return null;
  return <Found key={open.query} editor={editor} found={found} {...open} onAsk={onAsk} />;
};

SlashMenu.propTypes = {
  editor: PropTypes.object.isRequired,
  /** Called for blocks that need files first: 'pictures' or 'gallery'. */
  onAsk: PropTypes.func.isRequired,
};

export default SlashMenu;
