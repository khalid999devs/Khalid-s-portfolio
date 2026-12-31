import { memo, useLayoutEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { isEmail, sentenceOf } from './answers';
import { Bits } from './Pixels';

const TYPED = ['name', 'company', 'role', 'email', 'message'];
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Squares leave from where `count` of them stood. */
const scatter = (place, count) => {
  const row = document.createElement('span');
  row.className = 'bits note-dust';
  for (let i = 0; i < count; i += 1) {
    const bit = row.appendChild(document.createElement('i'));
    const turn = i * 2.4 + 0.6;
    bit.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${Math.cos(turn) * 0.7}em, ${Math.sin(turn) * 0.6}em) scale(0.4)`, opacity: 0 },
      ],
      { duration: 420, delay: i * 22, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
    );
  }
  place.append(row);
  setTimeout(() => row.remove(), 460 + count * 22);
};

/**
 * The place of one answer. Squares keep it, and each letter takes the place of
 * one of them. When somebody leaves the field the rest of them go.
 */
const Part = ({ name, words, gap, lit }) => {
  const typed = lit && TYPED.includes(name);
  const left = !words ? gap : typed ? Math.max(1, gap - words.length) : 0;
  const place = useRef(null);
  const dust = useRef(null);
  const before = useRef(left);

  useLayoutEffect(() => {
    const gone = before.current - left;
    before.current = left;
    if (isStill()) return;
    if (gone > 1 && !typed) {
      scatter(dust.current, Math.min(gone, 12));
      if (gone === gap) place.current.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'steps(4)' });
    }
    if (typed && words) place.current.querySelector('.bits > i')?.animate([{ transform: 'scale(1.7)' }, { transform: 'none' }], 160);
  }, [left, typed, words, gap]);

  return (
    <span ref={place} className='note-part' data-of={name} data-lit={lit || undefined} data-short={words.length <= gap || undefined}>
      {words && <b data-ink>{words}</b>}
      <span ref={dust} className='note-stand' />
      {left > 0 && <Bits count={left} />}
    </span>
  );
};
Part.propTypes = {
  name: PropTypes.string.isRequired,
  words: PropTypes.string.isRequired,
  gap: PropTypes.number.isRequired,
  lit: PropTypes.bool.isRequired,
};

/**
 * What arrives in the mail, written while the form is filled in. Only a picture
 * of the form, so it is silent for screen readers. A click on a gap goes to its
 * field all the same.
 */
const Note = ({ kind, draft, at, className = '' }) => {
  const pieces = sentenceOf(kind, draft, at);
  const message = draft.message.trim();
  const email = isEmail(draft.email) || at === 'email' ? draft.email.trim() : '';
  const length = pieces.reduce((sum, piece) => sum + (piece.words ?? piece).length + (piece.words === '' ? piece.gap : 0), 0);

  const go = (event) => {
    const of = event.target.closest('[data-of]')?.dataset.of;
    if (of) (document.getElementById(`letter-${of}`) ?? document.querySelector(`.letter [name=${of}]`))?.focus();
  };

  return (
    <div aria-hidden='true' className={`note ${className}`} onClick={go}>
      <p className='type-note note-says' data-no-ink>This is what I&rsquo;ll read</p>
      <p className='note-line' data-size={length > 190 ? 's' : length > 110 ? 'm' : undefined}>
        {pieces.map((piece, i) =>
          typeof piece === 'string' ? (
            <span key={`${kind} ${i}`}>{piece}</span>
          ) : (
            <span key={`${kind} ${piece.name}`}>
              {piece.before}
              <Part name={piece.name} words={piece.words} gap={piece.gap} lit={at === piece.name} />
              {piece.after}
            </span>
          )
        )}
      </p>
      <div className='note-rest' data-of='message' data-lit={at === 'message' || undefined} data-no-ink>
        {message ? <p>{message}</p> : <><Bits count={22} /><Bits count={13} /></>}
      </div>
      <p className='note-back'>
        I can write back to <Part name='email' words={email} gap={12} lit={at === 'email'} />
      </p>
    </div>
  );
};

Note.propTypes = {
  kind: PropTypes.string.isRequired,
  draft: PropTypes.object.isRequired,
  /** The field somebody is in. */
  at: PropTypes.string,
  className: PropTypes.string,
};

export default memo(Note);
