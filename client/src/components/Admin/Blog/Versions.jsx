import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { listVersions, readVersion } from '../../../axios/posts';
import Dialog from './Dialog';
import { momentOf } from './when';
import { readingLine, wordsIn } from './words';

const SHOWN = 1200;

/** The words of a stored text, a line for each block. */
const plain = (body) => {
  const { body: root } = new DOMParser().parseFromString(body.replace(/<\/(?:p|h2|h3|li|pre|td|th|summary|figcaption)>|<br>/g, '$&\n'), 'text/html');
  return root.textContent.replace(/\n\s*\n+/g, '\n').trim();
};

/** The texts this post had before. One is read before it comes back. */
const Versions = ({ postId, onTake, onClose }) => {
  const [versions, setVersions] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [wrong, setWrong] = useState('');

  useEffect(() => {
    listVersions(postId).then(setVersions, (error) => setWrong(error.message));
  }, [postId]);

  const open = async (id) => {
    setWrong('');
    try {
      setChosen(await readVersion(postId, id));
    } catch (error) {
      setWrong(error.message);
    }
  };
  const text = chosen ? plain(chosen.body) : '';

  return (
    <Dialog
      title={chosen ? `The text from ${momentOf(chosen.savedAt)}` : 'Older versions'}
      onClose={onClose}
      actions={
        chosen ? (
          <>
            <button type='button' className='btn' onClick={() => setChosen(null)}>Back to the list</button>
            <button type='button' className='btn is-main' onClick={() => onTake(chosen)}>Take this text</button>
          </>
        ) : (
          <button type='button' className='btn' onClick={onClose}>Close</button>
        )
      }
    >
      {wrong && <p role='alert' className='field-wrong'>{wrong}</p>}
      {chosen ? (
        <>
          <p><b>{chosen.title || 'Untitled'}</b>, {readingLine(wordsIn(text))}</p>
          <p className='version-text' tabIndex={0}>{text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text || 'No words.'}</p>
          <p>Title and text come back. What you have now is kept on this device, so you can undo it.</p>
        </>
      ) : (
        <>
          {!versions && !wrong && <p>Loading.</p>}
          {versions?.length === 0 && <p>There are none yet. One is kept when a saved text changes.</p>}
          {versions?.length > 0 && (
            <ul className='version-list'>
              {versions.map(({ id, title, savedAt }) => (
                <li key={id}>
                  <button type='button' onClick={() => open(id)}>
                    <span>{momentOf(savedAt)}</span>
                    <small>{title || 'Untitled'}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Dialog>
  );
};

Versions.propTypes = {
  postId: PropTypes.number.isRequired,
  onTake: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default Versions;
