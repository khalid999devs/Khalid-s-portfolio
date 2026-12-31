import { useState } from 'react';
import PropTypes from 'prop-types';
import { renameTag } from '../../../axios/posts';
import Dialog from './Dialog';

const LONGEST = 32;

const TagLine = ({ name, count, others, busy, onChange }) => {
  const [typed, setTyped] = useState(name);
  const [removes, setRemoves] = useState(false);
  const wanted = typed.replace(/\s+/g, ' ').trim();
  const twin = others.find((other) => other !== name && other.toLowerCase() === wanted.toLowerCase());

  return (
    <li>
      <form
        className='tag-line'
        onSubmit={(event) => {
          event.preventDefault();
          if (wanted && wanted !== name) onChange(name, wanted);
        }}
      >
        <input type='text' aria-label={`Name of the tag ${name}`} value={typed} maxLength={LONGEST} onChange={(event) => setTyped(event.target.value)} />
        <small>{count} {count === 1 ? 'post' : 'posts'}</small>
        {wanted && wanted !== name ? (
          <button type='submit' className='btn is-small' disabled={busy}>{twin ? 'Merge' : 'Rename'}</button>
        ) : (
          <button
            type='button'
            className={`btn is-small ${removes ? 'is-danger' : ''}`}
            disabled={busy}
            onClick={() => (removes ? onChange(name, '') : setRemoves(true))}
            onBlur={() => setRemoves(false)}
          >
            {removes ? 'Really remove' : 'Remove'}
          </button>
        )}
      </form>
      {twin && <p className='field-help'>“{twin}” is there already. The two become one.</p>}
    </li>
  );
};

TagLine.propTypes = {
  name: PropTypes.string.isRequired,
  count: PropTypes.number.isRequired,
  others: PropTypes.arrayOf(PropTypes.string).isRequired,
  busy: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
};

/** All tags at once: rename, merge, remove. Changes every post that has them. */
const TagsDialog = ({ tags, onChanged, onClose }) => {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const names = tags.map(([name]) => name);

  const change = async (from, to) => {
    setBusy(true);
    setWrong('');
    try {
      await renameTag(from, to);
      await onChanged();
    } catch (error) {
      setWrong(error.message);
    }
    setBusy(false);
  };

  return (
    <Dialog title='Tags' onClose={onClose} actions={<button type='button' className='btn is-main' onClick={onClose}>Done</button>}>
      <p>A change here is made in every post, also in those on the site.</p>
      {tags.length === 0 && <p>No post has a tag yet.</p>}
      <ul className='tag-lines'>
        {tags.map(([name, count]) => (
          <TagLine key={name} name={name} count={count} others={names} busy={busy} onChange={change} />
        ))}
      </ul>
      {wrong && <p role='alert' className='field-wrong'>{wrong}</p>}
    </Dialog>
  );
};

TagsDialog.propTypes = {
  tags: PropTypes.array.isRequired,
  onChanged: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default TagsDialog;
