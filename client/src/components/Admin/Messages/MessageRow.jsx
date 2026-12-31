import PropTypes from 'prop-types';
import { MdDeleteOutline, MdOutlineArchive, MdOutlineForwardToInbox, MdOutlineInbox, MdReply } from 'react-icons/md';
import { momentOf } from '../Blog/when';
import { aboutOf, answerLink, factsOf, MAIL_WORDS } from './letters';

/** One message. The line opens it in place. */
const MessageRow = ({ message, open, busy, onOpen, onMove, onUnread, onMail, onDelete }) => {
  const { id, name, box, mailState, mailError } = message;
  const unmailed = box !== 'held' && MAIL_WORDS[mailState];

  return (
    <li className='letter-row' data-unread={(!message.readAt && box === 'inbox') || undefined}>
      <h2>
        <button type='button' aria-expanded={open} aria-controls={`message-${id}`} onClick={onOpen}>
          <strong>
            {name} <span>{aboutOf(message)}</span>
          </strong>
          <time dateTime={message.createdAt}>{momentOf(message.createdAt)}</time>
          <span className='letter-first'>
            {unmailed && <b>{unmailed}</b>}
            {message.message}
          </span>
        </button>
      </h2>
      {open && (
        <div id={`message-${id}`} className='letter-open'>
          <p className='letter-words'>{message.message}</p>
          <dl className='letter-facts'>
            {factsOf(message).map(([label, value]) => [
              <dt key={label}>{label}</dt>,
              <dd key={`${label}-value`}>{value}</dd>,
            ])}
          </dl>
          {box === 'held' && (
            <p className='letter-mail'>This looked like it was written by a machine, so it was not mailed to you.</p>
          )}
          {unmailed && (
            <p className='letter-mail'>
              {mailState === 'failed' ? 'I tried to mail this to you and gave up.' : 'This is not in your mail yet. It is tried again by itself.'}
              {mailError && ` The mail server said “${mailError}”.`}
            </p>
          )}
          <div className='letter-does'>
            <a className='btn is-main' href={answerLink(message)}>
              <MdReply aria-hidden /> Answer
            </a>
            {box === 'inbox' ? (
              <button type='button' className='btn' disabled={busy} onClick={() => onMove('archive')}>
                <MdOutlineArchive aria-hidden /> Archive
              </button>
            ) : (
              <button type='button' className='btn' disabled={busy} onClick={() => onMove('inbox')}>
                <MdOutlineInbox aria-hidden /> Move to the inbox
              </button>
            )}
            {mailState !== 'sent' && (
              <button type='button' className='btn' disabled={busy} onClick={onMail}>
                <MdOutlineForwardToInbox aria-hidden /> Mail it to me now
              </button>
            )}
            {box === 'inbox' && (
              <button type='button' className='btn' disabled={busy} onClick={onUnread}>Mark as unread</button>
            )}
            <button type='button' className='btn is-danger' disabled={busy} onClick={onDelete}>
              <MdDeleteOutline aria-hidden /> Delete
            </button>
          </div>
        </div>
      )}
    </li>
  );
};

MessageRow.propTypes = {
  message: PropTypes.object.isRequired,
  open: PropTypes.bool.isRequired,
  busy: PropTypes.bool.isRequired,
  onOpen: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  onUnread: PropTypes.func.isRequired,
  onMail: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

export default MessageRow;
