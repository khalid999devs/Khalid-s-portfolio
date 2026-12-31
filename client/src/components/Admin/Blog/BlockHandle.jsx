import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { MdAdd, MdDragIndicator } from 'react-icons/md';
import { dropBlock } from './blockMoves';
import { openSlash } from './slash';

const elementsOf = ({ state, view }) => {
  const found = [];
  state.doc.forEach((node, offset) => found.push(view.nodeDOM(offset)));
  return found;
};

/** The place between two blocks closest to this height: its index, and how high it is. */
const gapAt = (elements, y) => {
  const boxes = elements.map((element) => element.getBoundingClientRect());
  const index = boxes.findIndex(({ top, height }) => y < top + height / 2);
  if (index === -1) return { index: boxes.length, y: boxes.at(-1).bottom + 8 };
  return { index, y: index ? (boxes[index - 1].bottom + boxes[index].top) / 2 : boxes[0].top - 8 };
};

/**
 * "+" and a handle beside the block under the pointer. For the mouse only: the
 * keyboard and the finger have the same things in the toolbar.
 */
const BlockHandle = ({ editor, onMenu }) => {
  const [block, setBlock] = useState(null);
  const [line, setLine] = useState(null);
  const ownRef = useRef(null);

  useEffect(() => {
    const { view } = editor;
    const page = view.dom.closest('.write-page');
    const look = ({ target, pointerType, buttons, clientY }) => {
      if (pointerType !== 'mouse' || buttons || ownRef.current?.contains(target)) return;
      const elements = view.editable ? elementsOf(editor) : [];
      const index = elements.findIndex((element) => {
        const { top, bottom } = element.getBoundingClientRect();
        return clientY >= top - 8 && clientY <= bottom + 8;
      });
      if (index === -1) setBlock(null);
      else {
        const top = elements[index].getBoundingClientRect().top - page.getBoundingClientRect().top;
        setBlock((before) => (before?.index === index && before.top === top ? before : { index, top }));
      }
    };
    const hide = () => setBlock(null);
    page.addEventListener('pointermove', look);
    page.addEventListener('pointerleave', hide);
    editor.on('update', hide);
    return () => {
      page.removeEventListener('pointermove', look);
      page.removeEventListener('pointerleave', hide);
      editor.off('update', hide);
    };
  }, [editor]);

  const choose = () => {
    const start = editor.state.doc.resolve(0).posAtIndex(block.index, 0);
    editor.commands.setNodeSelection(start);
    return start;
  };

  const add = () => {
    const start = choose();
    if (editor.state.doc.child(block.index).type.name === 'paragraph') editor.commands.setTextSelection(start + 1);
    openSlash(editor);
  };

  // Whole blocks land between whole blocks, so the editor's own dropping stays out of it.
  const drag = ({ dataTransfer }) => {
    const page = editor.view.dom.closest('.write-page');
    const moved = block.index;
    choose();
    dataTransfer.effectAllowed = 'move';
    dataTransfer.setData('text/plain', '');
    dataTransfer.setDragImage(elementsOf(editor)[moved], 0, 0);

    const over = (event) => {
      event.preventDefault();
      event.stopPropagation();
      setLine(gapAt(elementsOf(editor), event.clientY).y - page.getBoundingClientRect().top);
    };
    const end = () => {
      page.removeEventListener('dragover', over, true);
      page.removeEventListener('drop', drop, true);
      window.removeEventListener('dragend', end);
      setLine(null);
      setBlock(null);
    };
    // The move takes the handle away, and then no "dragend" comes.
    const drop = (event) => {
      event.preventDefault();
      event.stopPropagation();
      end();
      dropBlock(editor, moved, gapAt(elementsOf(editor), event.clientY).index);
      editor.view.focus();
    };
    page.addEventListener('dragover', over, true);
    page.addEventListener('drop', drop, true);
    window.addEventListener('dragend', end);
  };

  return (
    <>
      {line !== null && <div className='drop-line' style={{ top: line }} />}
      {block && (
        <div className='handle' ref={ownRef} style={{ top: block.top }}>
          <button type='button' tabIndex={-1} aria-label='Add a block below' title='Add a block below' onMouseDown={(event) => event.preventDefault()} onClick={add}>
            <MdAdd aria-hidden />
          </button>
          <button
            type='button'
            className='handle-grip'
            tabIndex={-1}
            draggable
            aria-label='This block'
            title='Drag to move, click for more'
            onDragStart={drag}
            onClick={(event) => {
              choose();
              onMenu(event.currentTarget);
            }}
          >
            <MdDragIndicator aria-hidden />
          </button>
        </div>
      )}
    </>
  );
};

BlockHandle.propTypes = {
  editor: PropTypes.object.isRequired,
  onMenu: PropTypes.func.isRequired,
};

export default BlockHandle;
