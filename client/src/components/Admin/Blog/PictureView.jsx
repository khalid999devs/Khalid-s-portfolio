import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import PropTypes from 'prop-types';
import { NodeViewContent, NodeViewWrapper } from '@tiptap/react';
import { MdCloseFullscreen, MdDeleteOutline, MdOpenInFull, MdRefresh } from 'react-icons/md';
import { reqFileWrapper } from '../../../axios/requests';
import { uploads } from './uploads';

const ALT_LENGTH = 320;

/** How far an upload is, over its own picture. */
const Progress = ({ job, onRetry, onRemove }) => {
  if (job?.state === 'failed' || !job) {
    return (
      <div className='pic-trouble' role='alert'>
        <p>{job?.message || 'This picture did not arrive. Add it again.'}</p>
        <div>
          {job?.again && (
            <button type='button' onClick={onRetry}>
              <MdRefresh aria-hidden /> Try again
            </button>
          )}
          <button type='button' onClick={onRemove}>
            <MdDeleteOutline aria-hidden /> Remove
          </button>
        </div>
      </div>
    );
  }
  const percent = Math.round(job.progress * 100);
  return (
    <div className='pic-progress' role='progressbar' aria-label='Uploading the picture' aria-valuenow={percent}>
      <span>{job.state === 'waiting' ? 'Preparing' : percent < 100 ? `${percent}%` : 'Almost there'}</span>
      <i style={{ transform: `scaleX(${Math.max(0.02, job.progress)})` }} />
    </div>
  );
};

Progress.propTypes = {
  job: PropTypes.object,
  onRetry: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
};

const PictureView = ({ node, editor, getPos, selected, updateAttributes, deleteNode }) => {
  const { src, alt, width, height, upload, wide } = node.attrs;
  const canGrow = editor.state.doc.resolve(getPos() ?? 0).depth === 0;
  const job = useSyncExternalStore(uploads.subscribe, () => (upload ? uploads.get(upload) : undefined));
  const altId = useId();
  // Shown from the device until the page is left, so nothing flickers.
  const [preview] = useState(() => (upload ? uploads.get(upload)?.preview : undefined));
  const address = preview || job?.preview || (src && reqFileWrapper(src));

  useEffect(() => {
    if (!upload) return undefined;
    uploads.show(upload, true);
    return () => uploads.show(upload, false);
  }, [upload]);

  // Not part of the history: undo takes back the picture, not its upload.
  useEffect(() => {
    if (src || job?.state !== 'done') return;
    const at = getPos();
    if (typeof at !== 'number') return;
    const { url, width: w, height: h } = job.picture;
    const { tr } = editor.state;
    tr.setNodeMarkup(at, undefined, { ...node.attrs, src: url, width: w, height: h, upload: null });
    editor.view.dispatch(tr.setMeta('addToHistory', false));
  }, [src, job, editor, getPos, node.attrs]);

  const choose = (event) => {
    if (event.target.closest('button') || !editor.isEditable) return;
    editor.commands.setNodeSelection(getPos());
    editor.view.focus();
  };

  return (
    <NodeViewWrapper as='figure' className='pic' data-selected={selected || undefined} data-wide={(wide && canGrow) || undefined}>
      <div className='pic-frame' contentEditable={false} data-drag-handle onClick={choose}>
        {address ? (
          <img
            src={address}
            alt={alt}
            width={width ?? undefined}
            height={height ?? undefined}
            className={src ? '' : 'is-going'}
            draggable={false}
          />
        ) : (
          <div className='pic-empty' />
        )}
        {!src && (
          <Progress job={job} onRetry={() => uploads.retry(upload)} onRemove={deleteNode} />
        )}
        {src && (
          <div className='pic-tools'>
            {canGrow && (
              <button type='button' onClick={() => updateAttributes({ wide: !wide })}>
                {wide ? <MdCloseFullscreen aria-hidden /> : <MdOpenInFull aria-hidden />}
                {wide ? 'Normal size' : 'Make it wide'}
              </button>
            )}
            <button type='button' className='is-danger' onClick={deleteNode} aria-label='Remove this picture' title='Remove'>
              <MdDeleteOutline aria-hidden />
            </button>
          </div>
        )}
      </div>
      <NodeViewContent
        as='figcaption'
        className='pic-caption'
        data-empty={node.content.size === 0 || undefined}
        aria-label='Caption'
      />
      <div className='pic-alt' contentEditable={false} data-missing={!alt.trim() || undefined}>
        <label htmlFor={altId}>Alt text</label>
        <input
          id={altId}
          type='text'
          value={alt}
          maxLength={ALT_LENGTH}
          placeholder='What is in the picture, for people who cannot see it'
          onChange={(event) => updateAttributes({ alt: event.target.value })}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            editor.commands.setTextSelection(getPos() + node.nodeSize - 1);
            editor.view.focus();
          }}
        />
      </div>
    </NodeViewWrapper>
  );
};

PictureView.propTypes = {
  node: PropTypes.object.isRequired,
  editor: PropTypes.object.isRequired,
  getPos: PropTypes.func.isRequired,
  selected: PropTypes.bool,
  updateAttributes: PropTypes.func.isRequired,
  deleteNode: PropTypes.func.isRequired,
};

export default PictureView;
