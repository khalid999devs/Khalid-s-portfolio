import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { MdClose } from 'react-icons/md';

const MOST = 6;
const LONGEST = 32;

/** Tags as words with a cross. `known` are those of the other posts. */
const Tags = ({ tags, known, onChange }) => {
  const [typed, setTyped] = useState('');
  const id = useId();
  const has = (tag) => tags.some((one) => one.toLowerCase() === tag.toLowerCase());

  const add = (text) => {
    const fresh = text
      .split(',')
      .map((tag) => tag.replace(/\s+/g, ' ').trim().slice(0, LONGEST))
      .filter((tag, index, all) => tag && !has(tag) && all.indexOf(tag) === index);
    setTyped('');
    if (fresh.length) onChange([...tags, ...fresh].slice(0, MOST));
  };

  return (
    <div className='field'>
      <label htmlFor={id}>
        <span>Tags</span>
        <small>{tags.length} of {MOST}</small>
      </label>
      {tags.length > 0 && (
        <ul className='tags'>
          {tags.map((tag) => (
            <li key={tag}>
              {tag}
              <button type='button' aria-label={`Remove ${tag}`} onClick={() => onChange(tags.filter((one) => one !== tag))}>
                <MdClose aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {tags.length < MOST && (
        <input
          id={id}
          type='text'
          list={`${id}-known`}
          value={typed}
          maxLength={LONGEST}
          autoComplete='off'
          enterKeyHint='done'
          placeholder='Type one and press Enter'
          onChange={(event) => {
            const { value } = event.target;
            // Chosen from the list, or ended with a comma.
            if (value.endsWith(',') || (known.includes(value) && !event.nativeEvent.inputType?.startsWith('insertText'))) add(value);
            else setTyped(value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              add(typed);
            } else if (event.key === 'Backspace' && !typed && tags.length) {
              onChange(tags.slice(0, -1));
            }
          }}
          onBlur={() => add(typed)}
        />
      )}
      <datalist id={`${id}-known`}>
        {known.filter((tag) => !has(tag)).map((tag) => <option key={tag} value={tag} />)}
      </datalist>
    </div>
  );
};

Tags.propTypes = {
  tags: PropTypes.arrayOf(PropTypes.string).isRequired,
  known: PropTypes.arrayOf(PropTypes.string).isRequired,
  onChange: PropTypes.func.isRequired,
};

export default Tags;
