import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { EMAIL } from '../Contact/contact';
import { SUBJECTS, textOf } from './answers';

const WORDS = {
  offline: "You seem to be offline. Everything you wrote is still here, so send it when you're back.",
  back: "You're online again. You can send it now.",
  server: "I can't reach my server right now. Everything you wrote is still here. Try again or send the same words from your own mail.",
  often: 'That was a lot of messages in a short time. Wait a few minutes or send the same words from your own mail.',
};

const OPEN_MS = 460; // as long as .trouble takes to open

/** Why it did not go, and another way for the same words. */
const Unsent = ({ why, kind, draft }) => {
  const note = useRef(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!why) return undefined;
    const open = setTimeout(() => note.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), OPEN_MS);
    return () => clearTimeout(open);
  }, [why]);

  const text = why && textOf(kind, draft);

  return (
    <div ref={note} className='trouble scroll-mb-10' data-open={Boolean(why) || undefined} data-no-ink>
      <div>
        <div className='unsent'>
          <p role='status' className='type-lead text-white'>{WORDS[why]}</p>
          {why && why !== 'back' && (
            <div className='mt-5 flex flex-wrap gap-3 type-body'>
              <a
                data-line
                className='story-button'
                href={`mailto:${EMAIL}?subject=${encodeURIComponent(SUBJECTS[kind])}&body=${encodeURIComponent(text.replace(/\n/g, '\r\n'))}`}
              >
                Open it in your mail
              </a>
              <button
                type='button'
                data-line
                className='story-button'
                onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}
              >
                <span className='grid text-left *:[grid-area:1/1]'>
                  <span aria-hidden='true' className='invisible'>Copy the words</span>
                  <span aria-live='polite'>{copied ? 'Copied' : 'Copy the words'}</span>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

Unsent.propTypes = {
  why: PropTypes.oneOf(Object.keys(WORDS)),
  kind: PropTypes.string.isRequired,
  draft: PropTypes.object.isRequired,
};

export default Unsent;
