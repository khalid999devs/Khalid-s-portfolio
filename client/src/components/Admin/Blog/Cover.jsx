import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { MdOutlineImage } from 'react-icons/md';
import { reqFileWrapper } from '../../../axios/requests';
import { PICTURE_TYPES } from './shrink';

const STILL = PICTURE_TYPES.filter((type) => type !== 'image/gif').join(',');

/** The picture of the post in lists and in shared links. */
const Cover = ({ upload, cover, alt, onChange }) => {
  const { progress, busy, wrong, take } = upload;
  const fileRef = useRef(null);
  const [over, setOver] = useState(false);

  const choose = () => fileRef.current?.click();

  return (
    <div
      className='cover'
      data-over={over || undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        take(event.dataTransfer.files[0]);
      }}
    >
      {cover ? (
        <img src={reqFileWrapper(cover)} alt={alt} className='cover-picture' />
      ) : (
        <button type='button' className='cover-empty' onClick={choose} disabled={busy}>
          <MdOutlineImage aria-hidden />
          <span>Choose a picture or drop it here</span>
        </button>
      )}
      {busy && (
        <div className='pic-progress' role='progressbar' aria-label='Uploading the cover' aria-valuenow={Math.round(progress * 100)}>
          <span>{progress ? `${Math.round(progress * 100)}%` : 'Preparing'}</span>
          <i style={{ transform: `scaleX(${Math.max(0.02, progress)})` }} />
        </div>
      )}
      {cover && (
        <div className='cover-actions'>
          <button type='button' className='btn is-small' onClick={choose} disabled={busy}>Replace</button>
          <button type='button' className='btn is-small' onClick={() => onChange({ cover: null })} disabled={busy}>Remove</button>
        </div>
      )}
      {wrong && <p role='alert' className='field-wrong'>{wrong}</p>}
      {cover && (
        <label className='field'>
          <span>Alt text</span>
          <input
            type='text'
            value={alt}
            maxLength={320}
            placeholder='What is in the picture'
            onChange={(event) => onChange({ coverAlt: event.target.value })}
          />
        </label>
      )}
      <input
        ref={fileRef}
        type='file'
        accept={STILL}
        hidden
        aria-label='Cover'
        onChange={(event) => {
          take(event.target.files[0]);
          event.target.value = '';
        }}
      />
    </div>
  );
};

Cover.propTypes = {
  upload: PropTypes.object.isRequired,
  cover: PropTypes.string,
  alt: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default Cover;
