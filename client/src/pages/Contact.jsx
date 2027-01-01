import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { useLenis } from 'lenis/react';
import Address from '../components/Contact/Address';
import Letter from '../components/Letter/Letter';
import Note from '../components/Letter/Note';
import Reader from '../components/Letter/Reader';
import { DOORS, EMPTY, firstName, keepDraft, keptDraft } from '../components/Letter/answers';
import '../components/Letter/letter.css';
import Loud from '../components/Text/Loud';
import MetaCard from '../components/utils/MetaCard';
import { usePageScroll } from '../hooks/usePageScroll';

const doorOf = (value) => (DOORS.some(([id]) => id === value) ? value : null);

const Contact = () => {
  usePageScroll();
  const lenis = useLenis();
  const [params, setParams] = useSearchParams();
  const asked = doorOf(params.get('for'));
  const [kept] = useState(keptDraft);
  const [kind, setKind] = useState(asked || doorOf(kept?.kind) || 'role');
  const [draft, setDraft] = useState(kept?.draft || EMPTY);
  const calm = useDeferredValue(draft);
  const [sent, setSent] = useState(false);
  const [flies, setFlies] = useState(false);
  const [awake, setAwake] = useState(false);
  const [at, setAt] = useState(null);
  const since = useRef(0);
  const reader = useRef(null);
  const robot = useRef(null);
  const words = useRef(null);
  const heading = useRef(null);

  // A link to another door, followed while the page is open.
  const [seen, setSeen] = useState(asked);
  if (asked !== seen) {
    setSeen(asked);
    if (asked) {
      setKind(asked);
      setSent(false);
    }
  }

  useEffect(() => {
    since.current ||= kept?.since || Date.now();
  }, [kept]);

  useEffect(() => {
    if (sent) {
      keepDraft(null);
      return;
    }
    const empty = Object.values(draft).every((value) => !value.length);
    keepDraft(empty ? null : { kind, draft, since: since.current });
  }, [kind, draft, sent]);

  const pickKind = (next) => {
    setKind(next);
    setParams({ for: next }, { replace: true, preventScrollReset: true });
  };

  const toTop = () => {
    lenis?.resize();
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const onSent = async () => {
    keepDraft(null);
    // The page was left while it was on its way.
    if (!words.current) return;
    // Before the words leave the page, since the squares take their places.
    const taken = await reader.current?.take(words.current).catch(() => false);
    if (!words.current) return;
    flushSync(() => {
      setSent(true);
      setAt(null);
      setFlies(Boolean(taken));
    });
    toTop();
    if (!taken) reader.current?.glad(true);
    heading.current.focus({ preventScroll: true });
  };

  const openAgain = (next, focus) => {
    flushSync(() => {
      setDraft(next);
      setSent(false);
    });
    reader.current?.glad(false);
    document.getElementById(`letter-${focus}`)?.focus();
  };

  const name = firstName(draft.name);
  // The words leave the page before the answer takes their place.
  const after = (ms) => `${ms + (flies ? 1300 : 0)}ms`;

  return (
    <main className='pt-[clamp(6rem,14svh,8.5rem)] page'>
      <MetaCard title='Contact' />
      <Reader ref={reader} anchor={robot} onAwake={() => setAwake(true)} />
      <div className='relative pb-[clamp(5rem,14svh,9rem)] story-frame'>
        <div ref={words} className='contact pointer-all' data-sent={sent || undefined}>
          {sent ? (
            <div key='sent' className='contact-title'>
              <h1 ref={heading} tabIndex={-1} className='row-in fit-room outline-none!' style={{ '--wait': after(0) }}>
                {name ? (
                  <>
                    <span className='type-title block [word-spacing:0.08em]'>Thank you,</span> <Loud most='min(10rem, 24svh)'>{name}</Loud>
                  </>
                ) : (
                  <Loud most='min(10rem, 24svh)'>Thank you</Loud>
                )}
              </h1>
              <p className='row-in mt-8 max-w-2xl type-item wrap-anywhere md:mt-10' style={{ '--wait': after(200) }}>
                I have your message and I&rsquo;ll write back to {draft.email.trim()}.
              </p>
              <div className='type-lead row-in mt-8 flex flex-wrap gap-x-10 gap-y-3 text-onPrimary-main' style={{ '--wait': after(400) }}>
                <button type='button' className='story-link' onClick={() => openAgain(draft, 'email')}>That address is wrong</button>
                <button type='button' className='story-link' onClick={() => openAgain({ ...EMPTY, name: draft.name, email: draft.email }, 'message')}>Write another one</button>
                <Link to='/projects' className='story-link'>See my projects</Link>
              </div>
            </div>
          ) : (
            <h1 className='contact-title type-title [word-spacing:0.06em]' data-no-ink>
              How can I <span>help?</span>
            </h1>
          )}
          <div className='contact-side'>
            <button
              ref={robot}
              type='button'
              aria-label='Touch the robot'
              disabled={!awake}
              onClick={() => reader.current?.greet()}
              className='contact-robot'
            />
            {!sent && <Note className='note-beside' kind={kind} draft={calm} at={at} />}
          </div>
          {!sent && (
            <div className='contact-form'>
              <Letter
                kind={kind}
                onKind={pickKind}
                draft={draft}
                onDraft={setDraft}
                calm={calm}
                at={at}
                onAt={setAt}
                since={() => since.current}
                reader={reader}
                onSent={onSent}
              />
              <div data-no-ink className='mt-16 border-t border-white/20 pt-8 md:mt-20'>
                <p className='type-lead text-onPrimary-main'>If you don&rsquo;t like forms you can mail me instead.</p>
                <Address className='mt-4' />
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
};

export default Contact;
