import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { NodeViewWrapper } from '@tiptap/react';
import { MdDeleteOutline, MdOpenInNew, MdPlayArrow } from 'react-icons/md';
import { enterLeaves } from './blockMoves';
import { videoFrom } from '../../../utils/youtube';

const CAPTION_LENGTH = 320;

const VideoView = ({ node, editor, getPos, selected, updateAttributes, deleteNode }) => {
  const { id, caption } = node.attrs;
  const [typed, setTyped] = useState(id && `https://youtu.be/${id}`);
  const linkRef = useRef(null);
  const linkId = useId();
  const captionId = useId();
  const onEnter = enterLeaves(editor, getPos);
  const wrong = Boolean(typed.trim()) && !videoFrom(typed);

  // A new one asks for its link at once.
  useEffect(() => {
    if (selected && !linkRef.current.value) linkRef.current.focus();
  }, [selected]);

  return (
    <NodeViewWrapper className='card' data-selected={selected || undefined}>
      <div className='card-sign' data-drag-handle>
        <MdPlayArrow aria-hidden />
        <span>YouTube video</span>
        {id && (
          <a className='tool' href={`https://www.youtube.com/watch?v=${id}`} target='_blank' rel='noopener noreferrer' aria-label='Look at it on YouTube' title='Look at it on YouTube'>
            <MdOpenInNew aria-hidden />
          </a>
        )}
        <button type='button' className='tool' onClick={deleteNode} aria-label='Remove this video' title='Remove'>
          <MdDeleteOutline aria-hidden />
        </button>
      </div>
      <div className='field'>
        <label htmlFor={linkId}>Link of the video</label>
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
          placeholder='https://www.youtube.com/watch?v='
          aria-invalid={wrong}
          aria-describedby={wrong ? `${linkId}-wrong` : undefined}
          onKeyDown={onEnter}
          onChange={(event) => {
            setTyped(event.target.value);
            updateAttributes({ id: videoFrom(event.target.value) ?? '' });
          }}
        />
        {wrong && <p id={`${linkId}-wrong`} role='alert' className='field-wrong'>This is not a link to a YouTube video.</p>}
        {!wrong && !id && <p className='field-note'>It is kept once it has a link.</p>}
      </div>
      <div className='field'>
        <label htmlFor={captionId}>Caption</label>
        <input
          id={captionId}
          type='text'
          value={caption}
          maxLength={CAPTION_LENGTH}
          readOnly={!editor.isEditable}
          placeholder='What the video shows'
          onKeyDown={onEnter}
          onChange={(event) => updateAttributes({ caption: event.target.value })}
        />
      </div>
    </NodeViewWrapper>
  );
};

VideoView.propTypes = {
  node: PropTypes.object.isRequired,
  editor: PropTypes.object.isRequired,
  getPos: PropTypes.func.isRequired,
  selected: PropTypes.bool,
  updateAttributes: PropTypes.func.isRequired,
  deleteNode: PropTypes.func.isRequired,
};

export default VideoView;
