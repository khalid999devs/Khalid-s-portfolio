import { useState } from 'react';
import PropTypes from 'prop-types';
import { momentOf } from './when';

/** What needs a decision, above the text. One line and its buttons each. */
const Notices = ({ session, now, problem, onProblemSeen, onSignIn }) => {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  const decide = (work) => async () => {
    setBusy(true);
    setFailed('');
    try {
      await work();
    } catch (error) {
      setFailed(error.message);
    } finally {
      setBusy(false);
    }
  };

  const { phase, message, offered, post, live, kept } = now;
  const items = [
    phase === 'signedOut' && {
      key: 'signedOut',
      text: 'You are signed out. The text is kept on this device until you are back.',
      actions: [['Sign in', onSignIn]],
    },
    phase === 'conflict' && {
      key: 'conflict',
      text: 'This post was changed in another window. Which text should stay?',
      actions: [
        ['Keep this one', decide(session.keepMine)],
        ['Show the other one', decide(session.takeTheirs)],
      ],
    },
    phase === 'error' && { key: 'error', text: message },
    phase === 'offline' &&
      live && { key: 'offline', text: `${message} Your changes are kept on this device.`, actions: [['Try again', decide(session.retry)]] },
    !kept && { key: 'kept', text: 'This browser cannot keep a copy of the text. Stay on the page until it is saved.' },
    offered && phase !== 'conflict' && {
      key: 'offered',
      text: `There is text from ${momentOf(offered.at)} on this device that was not saved. This version is from ${momentOf(post.updatedAt)}.`,
      actions: [
        ['Take it back', session.restoreCopy],
        ['Delete it', session.dropCopy],
      ],
    },
    problem && { key: 'problem', text: problem, actions: [['Close', onProblemSeen]] },
    failed && { key: 'failed', text: failed },
  ].filter(Boolean);

  return (
    <div className='notices' role='status'>
      {items.map(({ key, text, actions = [] }) => (
        <div className='notice' key={key}>
          <p>{text}</p>
          {actions.length > 0 && (
            <div>
              {actions.map(([label, act]) => (
                <button key={label} type='button' className='btn is-small' disabled={busy} onClick={act}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

Notices.propTypes = {
  session: PropTypes.object.isRequired,
  now: PropTypes.object.isRequired,
  problem: PropTypes.string.isRequired,
  onProblemSeen: PropTypes.func.isRequired,
  onSignIn: PropTypes.func.isRequired,
};

export default Notices;
