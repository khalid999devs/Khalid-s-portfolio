import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { slugify } from './slug';

/**
 * The end of the address. Made from the title until it is out. Afterwards
 * a change is possible, with a word about what happens to the old one.
 */
const Address = ({ folder = 'blog', slug, saved, title, live, wasOut, onChange }) => {
  const [typed, setTyped] = useState(null);
  const [wrong, setWrong] = useState('');
  const id = useId();
  const next = typed === null ? slug : slugify(typed);
  const fromTitle = slugify(title);
  const follows = fromTitle ? slug.startsWith(fromTitle) : slug.startsWith('draft-');
  const moves = wasOut && next && next !== saved;

  const apply = async (value) => {
    setWrong('');
    try {
      await onChange(value);
      setTyped(null);
    } catch (error) {
      setWrong(error.message);
    }
  };

  const leave = () => {
    if (typed === null) return;
    if (next === slug) setTyped(null);
    else apply(next);
  };

  return (
    <div className='field'>
      <label htmlFor={id}>
        <span>Address</span>
        {!wasOut && !live && !follows && (
          <button type='button' className='link' onClick={() => apply('')}>From the title</button>
        )}
      </label>
      <div className='address'>
        <span aria-hidden>/{folder}/</span>
        <input
          id={id}
          type='text'
          value={typed ?? (fromTitle || !follows ? slug : '')}
          placeholder='follows-the-title'
          maxLength={120}
          autoCapitalize='none'
          autoComplete='off'
          spellCheck={false}
          aria-describedby={`${id}-help`}
          onChange={(event) => {
            setTyped(event.target.value);
            setWrong('');
          }}
          onBlur={leave}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
            if (event.key === 'Escape') {
              setTyped(null);
              setWrong('');
            }
          }}
        />
      </div>
      <div id={`${id}-help`}>
        {wrong && <p role='alert' className='field-wrong'>{wrong}</p>}
        {!wrong && typed !== null && next !== typed && <p className='field-help'>It becomes /{folder}/{next || '…'}</p>}
        {!wrong && moves && (
          <p className='field-note'>
            The address changes. Links to /{folder}/{saved} keep working and lead to the new one.
          </p>
        )}
      </div>
    </div>
  );
};

Address.propTypes = {
  folder: PropTypes.string,
  slug: PropTypes.string.isRequired,
  saved: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  live: PropTypes.bool.isRequired,
  wasOut: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default Address;
