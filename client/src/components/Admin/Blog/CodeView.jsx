import { useState } from 'react';
import PropTypes from 'prop-types';
import { NodeViewContent, NodeViewWrapper } from '@tiptap/react';
import { marksOf } from '../../blog/body';
import { LANGUAGES, languageKey, languageLabel } from './languages';
import { linesFrom, toggleLines } from './lines';

// The server keeps this many, see FILE_NAME_LENGTH in server/utils/postBlocks.js.
const FILE_LENGTH = 80;

/** Which lines of the block at `at` are chosen, or null when the cursor is elsewhere. */
const chosenLines = ({ state }, at, node) => {
  const { from, to } = state.selection;
  if (from <= at || to >= at + node.nodeSize) return null;
  const lineAt = (position) => node.textContent.slice(0, position - at - 1).split('\n').length;
  return [lineAt(from), lineAt(to)];
};

/** A code block with its language, file name and marked lines, to be changed right there. */
const CodeView = ({ node, editor, getPos, updateAttributes }) => {
  const { file, lines } = node.attrs;
  const language = languageKey(node.attrs.language);
  const known = LANGUAGES.some(([key]) => key === language);
  // What is typed stays until it is a list of lines.
  const [typed, setTyped] = useState(null);

  const mark = () => {
    const [first, last] = chosenLines(editor, getPos(), node) ?? [1, 1];
    updateAttributes({ lines: toggleLines(lines, first, last) });
    editor.view.focus();
  };

  return (
    <NodeViewWrapper className='code'>
      <div className='block-head' contentEditable={false}>
        <select
          aria-label='Language of the code'
          value={language}
          disabled={!editor.isEditable}
          onChange={(event) => {
            updateAttributes({ language: event.target.value || null });
            editor.view.focus();
          }}
        >
          {!known && <option value={language}>{languageLabel(language)}</option>}
          {LANGUAGES.map(([key, name]) => (
            <option key={key} value={key}>{name}</option>
          ))}
        </select>
        <input
          type='text'
          className='code-file'
          aria-label='File name'
          placeholder='File name'
          value={file}
          maxLength={FILE_LENGTH}
          spellCheck={false}
          autoCapitalize='none'
          readOnly={!editor.isEditable}
          onChange={(event) => updateAttributes({ file: event.target.value })}
        />
        <button type='button' disabled={!editor.isEditable} title='Marks the line with the cursor, or the chosen lines' onMouseDown={(event) => event.preventDefault()} onClick={mark}>
          Mark line
        </button>
        <input
          type='text'
          className='code-lines'
          aria-label='Marked lines'
          placeholder='Lines, like 2, 4-6'
          value={typed ?? lines.replaceAll(',', ', ')}
          readOnly={!editor.isEditable}
          aria-invalid={typed !== null && linesFrom(typed) === null}
          onChange={(event) => {
            setTyped(event.target.value);
            const next = linesFrom(event.target.value);
            if (next !== null) updateAttributes({ lines: next });
          }}
          onBlur={() => setTyped(null)}
        />
      </div>
      <pre>
        <div className='code-marks' contentEditable={false} aria-hidden>
          {marksOf(lines).map(([from, to]) => (
            <i key={from} style={{ '--from': from - 1, '--rows': to - from + 1 }} />
          ))}
        </div>
        <NodeViewContent as='code' />
      </pre>
    </NodeViewWrapper>
  );
};

CodeView.propTypes = {
  node: PropTypes.object.isRequired,
  editor: PropTypes.object.isRequired,
  getPos: PropTypes.func.isRequired,
  updateAttributes: PropTypes.func.isRequired,
};

export default CodeView;
