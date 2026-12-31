import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { NodeViewWrapper } from '@tiptap/react';
import { MdDeleteOutline, MdOutlineSmartButton } from 'react-icons/md';
import { enterLeaves } from './blockMoves';
import { linkFrom } from './links';

const LABEL_LENGTH = 80;

const ButtonView = ({ node, editor, getPos, selected, updateAttributes, deleteNode }) => {
  const { label, href } = node.attrs;
  const [typed, setTyped] = useState(href.replace(/^mailto:/, ''));
  const labelRef = useRef(null);
  const linkRef = useRef(null);
  const labelId = useId();
  const linkId = useId();
  const wrong = Boolean(typed.trim()) && !linkFrom(typed);

  // A new one asks for its words at once.
  useEffect(() => {
    if (selected && !labelRef.current.value) labelRef.current.focus();
  }, [selected]);

  return (
    <NodeViewWrapper className='card' data-selected={selected || undefined}>
      <div className='card-sign' data-drag-handle>
        <MdOutlineSmartButton aria-hidden />
        <span>Button</span>
        <button type='button' className='tool' onClick={deleteNode} aria-label='Remove this button' title='Remove'>
          <MdDeleteOutline aria-hidden />
        </button>
      </div>
      <div className='field'>
        <label htmlFor={labelId}>Words on the button</label>
        <input
          ref={labelRef}
          id={labelId}
          type='text'
          value={label}
          maxLength={LABEL_LENGTH}
          readOnly={!editor.isEditable}
          placeholder='See the project'
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            linkRef.current.focus();
          }}
          onChange={(event) => updateAttributes({ label: event.target.value })}
        />
      </div>
      <div className='field'>
        <label htmlFor={linkId}>Where it goes</label>
        <input
          ref={linkRef}
          id={linkId}
          type='text'
          inputMode='url'
          autoComplete='off'
          autoCapitalize='none'
          spellCheck={false}
          value={typed}
          readOnly={!editor.isEditable}
          placeholder='https://'
          aria-invalid={wrong}
          aria-describedby={wrong ? `${linkId}-wrong` : undefined}
          onKeyDown={enterLeaves(editor, getPos)}
          onChange={(event) => {
            setTyped(event.target.value);
            updateAttributes({ href: linkFrom(event.target.value) ?? '' });
          }}
        />
        {wrong && <p id={`${linkId}-wrong`} role='alert' className='field-wrong'>This is not a link.</p>}
      </div>
      {!(label.trim() && href) && <p className='field-note'>It is kept once it has words and a link.</p>}
    </NodeViewWrapper>
  );
};

ButtonView.propTypes = {
  node: PropTypes.object.isRequired,
  editor: PropTypes.object.isRequired,
  getPos: PropTypes.func.isRequired,
  selected: PropTypes.bool,
  updateAttributes: PropTypes.func.isRequired,
  deleteNode: PropTypes.func.isRequired,
};

export default ButtonView;
