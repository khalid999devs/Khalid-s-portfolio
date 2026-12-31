import PropTypes from 'prop-types';
import { NodeViewContent, NodeViewWrapper, useEditorState } from '@tiptap/react';

// The server keeps this many, see MOST_COLUMNS in server/utils/postBody.js.
const MOST_COLUMNS = 12;

const TableView = ({ node, editor, getPos, deleteNode }) => {
  const columns = node.firstChild.childCount;
  const hasHead = node.firstChild.firstChild.type.name === 'tableHeader';
  const outside = useEditorState({
    editor,
    selector: ({ editor: { state } }) => {
      const at = getPos();
      const { from } = state.selection;
      return typeof at !== 'number' || from <= at || from >= at + node.nodeSize;
    },
  });

  // The tools work on the cell with the cursor, or on the last one.
  const run = (command) => () => {
    const chain = editor.chain();
    if (outside) chain.setTextSelection(getPos() + node.nodeSize - 4);
    chain[command]().focus().run();
  };

  const tools = [
    ['Add row', 'addRowAfter'],
    ['Add column', 'addColumnAfter', columns >= MOST_COLUMNS],
    ['Remove row', 'deleteRow', node.childCount === 1],
    ['Remove column', 'deleteColumn', columns === 1],
  ];

  return (
    <NodeViewWrapper className='table-block'>
      <div className='block-head' contentEditable={false}>
        {tools.map(([label, command, off]) => (
          <button key={command} type='button' disabled={off || !editor.isEditable} onMouseDown={(event) => event.preventDefault()} onClick={run(command)}>
            {label}
          </button>
        ))}
        <button
          type='button'
          aria-pressed={hasHead}
          disabled={!editor.isEditable}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            const at = getPos();
            editor.chain().setTextSelection(at + 4).toggleHeaderRow().focus().run();
          }}
        >
          Header row
        </button>
        <button type='button' disabled={!editor.isEditable} onClick={deleteNode}>Remove table</button>
      </div>
      <NodeViewContent className='table-scroll' />
    </NodeViewWrapper>
  );
};

TableView.propTypes = {
  node: PropTypes.object.isRequired,
  editor: PropTypes.object.isRequired,
  getPos: PropTypes.func.isRequired,
  deleteNode: PropTypes.func.isRequired,
};

export default TableView;
