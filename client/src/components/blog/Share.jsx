import { useEffect, useState, useSyncExternalStore } from 'react';
import PropTypes from 'prop-types';
import { postPath } from '../../Constants/routes';
import { mail } from '../Contact/contact';

const never = () => () => {};
// A phone has its own way to send things on. A computer has the clipboard.
const canSend = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;

/** What a reader can do after the last line. */
const Share = ({ post }) => {
  const [said, setSaid] = useState('');
  const sends = useSyncExternalStore(never, canSend, () => false);
  const address = () => window.location.origin + postPath(post);

  useEffect(() => {
    if (!said) return undefined;
    const timer = setTimeout(() => setSaid(''), 2500);
    return () => clearTimeout(timer);
  }, [said]);

  const copy = () =>
    Promise.resolve(navigator.clipboard?.writeText(address()) ?? Promise.reject()).then(
      () => setSaid('Link copied'),
      () => setSaid('It didn’t work')
    );
  // Somebody who closes the sheet again has done nothing wrong.
  const send = () => navigator.share({ title: post.title, url: address() }).catch(() => {});

  return (
    <div className='type-lead mt-14 flex flex-wrap items-center gap-x-9 gap-y-4 md:mt-16'>
      <a href={mail(`About "${post.title}"`)} className='type-body story-button'>Write to me about it</a>
      {sends && <button type='button' className='type-body story-button' data-line onClick={send}>Send it to a friend</button>}
      <button type='button' className='type-body story-button' data-line onClick={copy}>
        <span className='grid *:[grid-area:1/1]'>
          <span aria-hidden='true' className='invisible'>Copy the link</span>
          <span aria-live='polite' className='text-left'>{said || 'Copy the link'}</span>
        </span>
      </button>
    </div>
  );
};

Share.propTypes = { post: PropTypes.object.isRequired };

export default Share;
