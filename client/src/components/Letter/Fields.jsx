import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Edge } from './Pixels';

/** What is asked. Its square lights up once the answer is there. */
const Label = ({ children, note, done }) => (
  <>
    <span>{children}</span>
    {note && <small>{note}</small>}
    <i aria-hidden='true' className='lamp' data-lit={done || undefined} />
  </>
);
Label.propTypes = { children: PropTypes.node.isRequired, note: PropTypes.string, done: PropTypes.bool };

/** A question, the box for its answer, and what is wrong with it below. */
export const Field = ({ label, note, wrong, done, hint, value, long, ...props }) => {
  const Tag = long ? 'textarea' : 'input';
  const about = {
    ...props,
    value,
    placeholder: hint,
    autoCapitalize: props.autoCapitalize ?? (long ? 'sentences' : 'off'),
    'aria-invalid': wrong ? true : undefined,
    'aria-describedby': wrong ? `${props.id}-wrong` : undefined,
  };
  return (
    <div className='ask'>
      <label htmlFor={props.id} className='ask-label'>
        <Label note={note} done={done && !wrong}>{label}</Label>
      </label>
      <div className='box' data-long={long || undefined} data-wrong={Boolean(wrong) || undefined}>
        <Edge />
        {/* The same words again. The long box grows with them, and the robot finds the caret. */}
        <div aria-hidden='true' data-ghost data-ink data-no-ink={value ? undefined : true} className='invisible'>
          {long ? `${value || hint}\u200b` : value}
        </div>
        <Tag {...about} {...(long && { rows: 4 })} />
      </div>
      <Trouble id={`${props.id}-wrong`}>{wrong}</Trouble>
    </div>
  );
};
Field.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  note: PropTypes.string,
  hint: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  wrong: PropTypes.string,
  done: PropTypes.bool,
  long: PropTypes.bool,
  autoCapitalize: PropTypes.string,
};

export const Trouble = ({ id, children }) => (
  <div className='trouble' data-open={Boolean(children) || undefined}>
    <p id={id}>{children}</p>
  </div>
);
Trouble.propTypes = { id: PropTypes.string, children: PropTypes.node };

/** Choices as buttons, one of them or, with an array in `value`, any number. */
export const Picks = ({ name, label, note, choices, value, onPick }) => {
  const many = Array.isArray(value);
  const group = useRef(null);
  const chosen = (id) => (many ? value.includes(id) : value === id);

  // A radio button can't be let go again without help.
  useEffect(() => {
    const element = group.current;
    if (many) return undefined;
    const onClick = (event) => {
      if (event.target.matches('input') && event.target.value === value) onPick('');
    };
    element.addEventListener('click', onClick);
    return () => element.removeEventListener('click', onClick);
  }, [many, value, onPick]);

  return (
    <fieldset ref={group} className='ask'>
      <legend className='ask-label'>
        <Label note={note} done={value.length > 0}>{label}</Label>
      </legend>
      <div className='picks' data-pairs={choices.length === 4 || undefined}>
        {choices.map(([id, , words]) => (
          <label key={id} className='pick' data-ink={chosen(id) || undefined} data-no-ink={chosen(id) ? undefined : true}>
            <Edge />
            <input
              type={many ? 'checkbox' : 'radio'}
              name={name}
              value={id}
              checked={chosen(id)}
              className='sr-only'
              onChange={() => {
                if (!many) onPick(id);
                else onPick(chosen(id) ? value.filter((one) => one !== id) : [...value, id]);
              }}
            />
            <i aria-hidden='true' className='tick' />
            <span>{words}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};
Picks.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  note: PropTypes.string,
  choices: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.string)).isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.arrayOf(PropTypes.string)]).isRequired,
  onPick: PropTypes.func.isRequired,
};
