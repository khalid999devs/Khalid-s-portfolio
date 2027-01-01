import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import PropTypes from 'prop-types';
import { glide } from '../../utils/motion';
import Doors from './Doors';
import { Field, Picks } from './Fields';
import Note from './Note';
import Onward from './Onward';
import Unsent from './Unsent';
import { ASKS, BUILDING, isEmail, LIMITS, meantBy, NEEDED, settled, stillNeeded, TERMS, wrongIn } from './answers';
import { sendLetter } from './send';

const TEXT = 'input:not([type=radio], [type=checkbox], [tabindex="-1"]), textarea';
const LOW = 300; // letters left when the page starts to say so

/** The form. Why somebody writes comes first, then only what that needs. */
const Letter = ({ kind, onKind, draft, onDraft, calm, at, onAt, since, reader, onSent }) => {
  const form = useRef(null);
  const busy = useRef(false);
  const nodded = useRef(new Set());
  const [sending, setSending] = useState(false);
  const [wrong, setWrong] = useState({});
  const [why, setWhy] = useState();
  const [meant, setMeant] = useState('');
  const [field, setField] = useState(null);

  useEffect(() => {
    if (why !== 'offline') return undefined;
    const back = () => setWhy('back');
    window.addEventListener('online', back);
    return () => window.removeEventListener('online', back);
  }, [why]);

  const write = (name, value) => {
    const next = { ...draft, [name]: value };
    onDraft(next);
    if (name === 'email') setMeant('');
    if (wrong[name]) setWrong((was) => ({ ...was, [name]: wrongIn(next)[name] }));
  };

  const complain = (found) => {
    flushSync(() => setWrong(found));
    reader.current?.shake();
    const first = form.current.querySelector('[aria-invalid]');
    first?.focus();
    // It may have the focus already, with the words about it below the screen.
    first?.scrollIntoView({ block: 'nearest' });
  };

  const send = async () => {
    if (busy.current) return;
    const found = wrongIn(draft);
    if (Object.keys(found).length) {
      complain(found);
      return;
    }
    busy.current = true;
    setSending(true);
    setWhy(undefined);
    const answer = await sendLetter(kind, draft, since());
    if (answer.sent) {
      onSent(); // takes the form away
      return;
    }
    busy.current = false;
    // The page was left while it was on its way.
    if (!form.current) return;
    setSending(false);
    if (answer.why === 'field' && ['name', 'message', 'email'].includes(answer.field)) {
      complain({ [answer.field]: 'My server did not accept this. Can you look at it again?' });
      return;
    }
    reader.current?.shake();
    setWhy(answer.why === 'field' ? 'server' : answer.why);
  };

  const onward = () => {
    const fields = [...form.current.querySelectorAll(TEXT)];
    const next = fields[fields.indexOf(document.activeElement) + 1];
    if (next) next.focus();
    else send();
  };

  const onKeyDown = (event) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || !event.target.matches(TEXT)) return;
    if (event.metaKey || event.ctrlKey) {
      event.preventDefault();
      send();
    } else if (event.target.tagName === 'INPUT') {
      event.preventDefault();
      onward();
    }
  };

  // With Tab the browser is happy when the first line can be seen.
  const onKeyUp = (event) => {
    if (event.key === 'Tab' && event.target.matches(TEXT)) event.target.scrollIntoView({ block: 'nearest', behavior: glide() });
  };

  const onFocus = (event) => {
    if (event.target.matches('input, textarea')) onAt(event.target.name);
    if (!event.target.matches(TEXT)) return;
    setField(event.target);
    reader.current?.lookAt(event.target);
  };

  const onBlur = (event) => {
    const { name, value } = event.target;
    onAt(null);
    if (!event.target.matches(TEXT)) return;
    setField(null);
    reader.current?.lookAt(null);
    if (!value.trim()) return;
    if (name === 'email') {
      setMeant(meantBy(value));
      if (!isEmail(value)) {
        setWrong((was) => ({ ...was, email: wrongIn({ ...draft, email: value }).email }));
        reader.current?.shake();
        return;
      }
    }
    if (nodded.current.has(name)) return;
    nodded.current.add(name);
    reader.current?.nod();
  };

  const text = (name) => ({
    id: `letter-${name}`,
    name,
    value: draft[name],
    maxLength: LIMITS[name],
    wrong: wrong[name],
    done: name === 'email' ? isEmail(draft.email) : Boolean(draft[name].trim()),
    readOnly: sending,
    onChange: (event) => write(name, event.target.value),
  });
  const open = wrongIn(draft);
  const left = LIMITS.message - draft.message.length;

  return (
    <form
      ref={form}
      noValidate
      aria-label='Write to Khalid'
      aria-busy={sending || undefined}
      className='letter'
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <Doors value={kind} onPick={onKind} />

      <div className='pair'>
        <Field {...text('name')} label='Your name' hint='Sarah Lind' required autoComplete='name' autoCapitalize='words' enterKeyHint='next' spellCheck={false} />
        <div>
          <Field {...text('email')} label='Your email' hint='sarah@example.com' required type='email' inputMode='email' autoComplete='email' enterKeyHint='next' spellCheck={false} />
          {meant && !wrong.email && (
            <p role='status' className='mt-2.5 type-body text-onPrimary-main'>
              Did you mean{' '}
              <button type='button' className='text-white story-link' onClick={() => write('email', meant)}>{meant}</button>?
            </p>
          )}
        </div>
      </div>

      {kind === 'role' && (
        <div key='role' className='door'>
          <div className='pair'>
            <Field {...text('company')} label='Your company' note='optional' hint='Acme' autoComplete='organization' autoCapitalize='words' enterKeyHint='next' spellCheck={false} />
            <Field {...text('role')} label='The role' note='optional' hint='Mobile engineer' autoComplete='off' autoCapitalize='sentences' enterKeyHint='next' />
          </div>
          <Picks name='terms' label='What kind of work is it?' note='optional' choices={TERMS} value={draft.terms} onPick={(value) => write('terms', value)} />
        </div>
      )}
      {kind === 'project' && (
        <div key='project' className='door'>
          <Picks name='building' label='What do you need?' note='optional, pick any' choices={BUILDING} value={draft.building} onPick={(value) => write('building', settled(value))} />
        </div>
      )}

      <div>
        <Field {...text('message')} long label={ASKS[kind][0]} hint={ASKS[kind][1]} required enterKeyHint='enter' />
        {left < LOW && <p className='mt-2 type-note text-secondary-light' data-no-ink>{left} letters left</p>}
      </div>

      {/* Nobody can see or reach this one. Programs fill it in, and with this name no browser does. */}
      <div aria-hidden='true' className='absolute top-0 -left-[200vw]' data-no-ink>
        <label>
          Leave this empty
          <input tabIndex={-1} name='topic' autoComplete='off' value={draft.middleName} onChange={(event) => write('middleName', event.target.value)} />
        </label>
      </div>

      <Note className='note-inside' kind={kind} draft={calm} at={at} />

      <div className='send-row' data-no-ink>
        <button type='submit' className='type-lead send story-button' data-busy={sending || undefined} aria-disabled={sending || undefined} aria-describedby='letter-needed'>
          <span aria-hidden='true' className='send-bits'>
            {NEEDED.map((name, n) => <i key={name} data-lit={!open[name] || undefined} style={{ '--wait': `${n * 160}ms` }} />)}
          </span>
          Send message
        </button>
        <div className='type-note text-secondary-light'>
          <p id='letter-needed' className='text-onPrimary-main'>{stillNeeded(draft)}</p>
          <p>I keep what you send so I can write back to you.</p>
        </div>
      </div>
      <span role='status' className='sr-only'>{sending ? 'Sending' : ''}</span>
      <Unsent why={why} kind={kind} draft={draft} />

      <Onward field={field} words={field ? draft[field.name] : ''} last={field?.name === 'message'} onNext={onward} />
    </form>
  );
};

Letter.propTypes = {
  kind: PropTypes.string.isRequired,
  onKind: PropTypes.func.isRequired,
  draft: PropTypes.object.isRequired,
  onDraft: PropTypes.func.isRequired,
  /** The draft a moment later, for what may follow behind the typing. */
  calm: PropTypes.object.isRequired,
  /** The name of the field somebody is in. */
  at: PropTypes.string,
  onAt: PropTypes.func.isRequired,
  since: PropTypes.func.isRequired,
  reader: PropTypes.shape({ current: PropTypes.object }).isRequired,
  onSent: PropTypes.func.isRequired,
};

export default Letter;
