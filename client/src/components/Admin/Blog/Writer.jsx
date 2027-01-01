import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import PropTypes from 'prop-types';
import { Link, useBlocker, useNavigate } from 'react-router-dom';
import { EditorContent, useEditorState } from '@tiptap/react';
import { MdArrowBack, MdOpenInNew, MdOutlineVisibility, MdTune } from 'react-icons/md';
import { onSignedIn } from '../../../axios/signIn';
import { copyPost, readPost, savePost, uploadCover } from '../../../axios/posts';
import BlockHandle from './BlockHandle';
import BlockMenu from './BlockMenu';
import { createCopies } from './copies';
import Details from './Details';
import Dialog from './Dialog';
import Notices from './Notices';
import Question from './Question';
import { PublishQuestion } from './Questions';
import { createPostSession } from './session';
import { PICTURE_TYPES } from './shrink';
import SignIn from './SignIn';
import SlashMenu from './SlashMenu';
import State from './State';
import Toolbar from './Toolbar';
import { uploads } from './uploads';
import Versions from './Versions';
import { useCover } from './useCover';
import { landIn, usePostEditor } from './usePostEditor';
import { isAhead, timeOf } from './when';
import { factsOf, readingLine } from './words';

const WIDE = '(min-width: 1100px)';
const watchWidth = (listener) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};

// A save that takes longer than this no longer holds somebody who wants to leave.
const PATIENCE = 8000;

const NOTHING = { words: 0, first: '', pictures: 0, withoutAlt: 0, unfinished: 0 };

const openSession = (post) =>
  createPostSession({
    post,
    // Quiet: this page has its own way to say that the session ended.
    save: (id, fields) => savePost(id, fields, { quiet: true }),
    load: readPost,
    copies: createCopies(window.localStorage, post.id, Math.random().toString(36).slice(2)),
  });

const saveLine = ({ phase, dirty, live, savedAt, state }) => {
  if (state === 'trash') return '';
  if (phase === 'saving') return live ? 'Sending' : 'Saving';
  if (phase === 'offline') return live ? 'Not sent' : 'Not saved, trying again';
  if (phase === 'signedOut' || phase === 'conflict' || phase === 'error') return 'Not saved';
  if (dirty) return live ? 'Changes not sent' : 'Not saved yet';
  if (savedAt) return `${live ? 'Updated' : 'Saved'} ${timeOf(savedAt)}`;
  return live ? 'Up to date' : 'Saved';
};

/** The writing screen for one post. */
const Writer = ({ post: opened, knownTags }) => {
  const navigate = useNavigate();
  const [session] = useState(() => openSession(opened));
  const now = useSyncExternalStore(session.subscribe, session.get);
  const { fields, post, state, live, dirty, phase } = now;
  const sum = useSyncExternalStore(uploads.subscribe, uploads.sum);
  const cover = useCover(
    (file, onProgress) => uploadCover(post.id, file, onProgress),
    (saved) => session.change({ cover: saved.cover })
  );
  const going = sum.going + Number(cover.busy);
  const wide = useSyncExternalStore(watchWidth, () => window.matchMedia(WIDE).matches);

  const [linking, setLinking] = useState(false);
  // The button the menu of a block hangs on.
  const [menu, setMenu] = useState(null);
  const pageRef = useRef(null);
  const fileRef = useRef(null);
  const [problem, setProblem] = useState('');
  const [asked, setAsked] = useState('');
  const [chosen, setChosen] = useState(null);
  const [stuck, setStuck] = useState(false);
  // In the trash a post is only read. It has to come back first.
  const editable = state !== 'trash';
  const details = editable && (chosen ?? wide);

  const { editor, addPictures } = usePostEditor({
    postId: post.id,
    body: fields.body,
    bodyVersion: now.bodyVersion,
    onChange: session.bodyChanged,
    onReady: (instance) => session.attach(() => instance.getHTML()),
    onProblem: setProblem,
    onLink: () => setLinking(true),
    onMenu: () => setMenu(pageRef.current.querySelector('[data-menu]')),
  });
  const facts = useEditorState({ editor, selector: ({ editor: one }) => (one ? factsOf(one.state.doc) : NOTHING) }) ?? NOTHING;

  useEffect(
    () => () => {
      session.dispose();
      uploads.clear();
    },
    [session]
  );

  useEffect(() => {
    editor?.setEditable(editable, false);
  }, [editor, editable]);

  const unsafe = dirty || going > 0 || sum.failed > 0;
  const blocker = useBlocker(unsafe);
  const leaves = blocker.state === 'blocked';
  // A draft is saved on the way out. Only what cannot be saved needs a question.
  const savesItself = leaves && !live && going === 0 && sum.failed === 0 && !(stuck && dirty);

  useEffect(() => {
    if (!savesItself) return undefined;
    let over = false;
    const giveUp = () => {
      if (!over) setStuck(true);
    };
    const timer = setTimeout(giveUp, PATIENCE);
    session.save().then(() => {
      if (!over) blocker.proceed();
    }, giveUp);
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [savesItself, session, blocker]);

  useEffect(() => {
    if (!unsafe) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsafe]);

  useEffect(() => {
    const keep = () => {
      if (document.visibilityState === 'hidden') session.keepCopy();
    };
    const online = () => {
      if (session.get().phase === 'offline' && !session.get().live) session.retry().catch(() => {});
    };
    // A file dropped beside the text would open in place of the page.
    const hold = (event) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    };
    document.addEventListener('visibilitychange', keep);
    window.addEventListener('pagehide', session.keepCopy);
    window.addEventListener('online', online);
    window.addEventListener('dragover', hold);
    window.addEventListener('drop', hold);
    return () => {
      document.removeEventListener('visibilitychange', keep);
      window.removeEventListener('pagehide', session.keepCopy);
      window.removeEventListener('online', online);
      window.removeEventListener('dragover', hold);
      window.removeEventListener('drop', hold);
    };
  }, [session]);

  useEffect(
    () =>
      onSignedIn(() => {
        if (session.get().phase === 'signedOut') session.retry().catch(() => {});
      }),
    [session]
  );

  // Saving by hand, out of habit.
  useEffect(() => {
    const save = (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      if (!session.get().live) session.save().catch(() => {});
    };
    window.addEventListener('keydown', save);
    return () => window.removeEventListener('keydown', save);
  }, [session]);

  if (!editor) return null;

  const askPictures = (kind) => {
    fileRef.current.dataset.kind = kind;
    fileRef.current.click();
  };
  const close = () => setAsked('');
  const act = (changes, then = close) => async () => {
    await session.act(changes);
    then();
  };
  const waiting = going > 0;
  const primary = () => {
    if (state === 'trash') return { label: 'Restore', act: () => session.act({ status: 'draft' }).catch((error) => setProblem(error.message)) };
    if (live) return { label: 'Update', off: !dirty || waiting, act: () => session.save().catch(() => {}) };
    const label = isAhead(fields.publishedAt) ? 'Schedule' : 'Publish';
    return { label, off: waiting, act: () => setAsked('publish') };
  };
  const main = primary();
  const overlay = details && !wide;
  const lost = dirty && (live || stuck);
  let leavingTitle = 'Leave without the missing pictures?';
  if (waiting) leavingTitle = 'Pictures are still uploading';
  else if (lost) leavingTitle = live ? 'These changes are not on the site yet' : 'The last changes could not be saved';

  const line = waiting ? `Uploading ${going}` : saveLine(now);

  return (
    <div className='write'>
      <header className='write-bar'>
        <Link to='/admin/blog' className='write-back' aria-label='All posts'>
          <MdArrowBack aria-hidden />
          <span>Blog</span>
        </Link>
        <State state={state} />
        <p className='write-saved' role='status' data-length={line.length > 13 ? 'long' : undefined} data-clean={(live && !dirty && phase === 'idle' && !waiting) || undefined}>
          {line}
        </p>
        <div className='write-actions'>
          <a
            className='btn is-quiet'
            href={`/admin/blog/${post.id}/preview${dirty ? '?unsaved' : ''}`}
            target='_blank'
            rel='noopener'
            aria-label='See it like a visitor, in a new tab'
            title='See it like a visitor'
            onClick={session.keepCopy}
          >
            <MdOutlineVisibility aria-hidden />
            <span>Preview</span>
          </a>
          {state === 'published' && (
            <a className='btn is-quiet' href={`/blog/${post.slug}`} target='_blank' rel='noopener' aria-label='Open the post on the site'>
              <MdOpenInNew aria-hidden />
              <span>Open</span>
            </a>
          )}
          {editable && (
            <button
              type='button'
              className='btn is-quiet'
              aria-expanded={details}
              aria-label='Details'
              onClick={() => setChosen(!details)}
            >
              <MdTune aria-hidden />
              <span>Details</span>
            </button>
          )}
          <button type='button' className='btn is-main' disabled={main.off || (state !== 'draft' && phase === 'saving')} onClick={main.act}>
            {main.label}
          </button>
        </div>
      </header>

      <div className='write-room' data-details={(details && wide) || undefined}>
        <main className='write-page' inert={overlay} ref={pageRef}>
          <Notices
            session={session}
            now={now}
            // The details say it themselves while they are open.
            problem={problem || (details ? '' : cover.wrong)}
            onProblemSeen={() => {
              setProblem('');
              cover.forget();
            }}
            onSignIn={() => setAsked('signIn')}
          />
          <div className='write-title' data-text={`${fields.title} `}>
            <textarea
              rows={1}
              value={fields.title}
              maxLength={200}
              aria-label='Title'
              placeholder='Title'
              autoFocus={!opened.title}
              readOnly={!editable}
              onChange={(event) => session.change({ title: event.target.value.replace(/\n/g, ' ') })}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                event.preventDefault();
                landIn(editor, 0);
              }}
            />
          </div>
          {editable ? (
            <div className='write-tools'>
              <Toolbar editor={editor} onPictures={() => askPictures('pictures')} onMenu={setMenu} linking={linking} setLinking={setLinking} />
            </div>
          ) : (
            <p className='write-trash'>This post is in the trash. Restore it to go on writing.</p>
          )}
          <EditorContent editor={editor} />
          {editable && (
            <>
              <BlockHandle editor={editor} onMenu={setMenu} />
              <SlashMenu editor={editor} onAsk={askPictures} />
              {menu && <BlockMenu editor={editor} anchor={menu} onClose={() => setMenu(null)} />}
              <input
                ref={fileRef}
                type='file'
                accept={PICTURE_TYPES.join(',')}
                multiple
                hidden
                aria-label='Pictures'
                onChange={(event) => {
                  addPictures([...event.target.files], event.target.dataset.kind === 'gallery');
                  // The same file can be chosen again.
                  event.target.value = '';
                }}
              />
            </>
          )}
          <p className='write-count'>
            {readingLine(facts.words)}
            {sum.failed > 0 && <b> {sum.failed === 1 ? 'One picture is missing.' : `${sum.failed} pictures are missing.`}</b>}
          </p>
        </main>
        {details && (
          <Details
            session={session}
            now={now}
            facts={facts}
            knownTags={knownTags}
            cover={cover}
            overlay={overlay}
            onClose={() => setChosen(false)}
            onAsk={setAsked}
          />
        )}
      </div>

      {asked === 'publish' && (
        <PublishQuestion fields={fields} facts={facts} lost={sum.failed} onYes={act({ status: 'published' })} onClose={close} />
      )}
      {asked === 'draft' && (
        <Question title='Take it off the site?' yes='Back to draft' onYes={act({ status: 'draft' })} onClose={close}>
          <p>The post becomes a draft again. Its address answers with “not found” until you publish it once more.</p>
        </Question>
      )}
      {asked === 'trash' && (
        <Question
          title='Move it to the trash?'
          yes='Move to the trash'
          danger
          onYes={act({ status: 'trash' }, () => navigate('/admin/blog'))}
          onClose={close}
        >
          <p>{live ? 'It disappears from the site. ' : ''}You can restore it from the trash at any time.</p>
        </Question>
      )}
      {asked === 'copy' && (
        <Question
          title='Make a copy of this post?'
          yes='Make a copy'
          onYes={async () => {
            if (!live) await session.save();
            const { id } = await copyPost(post.id);
            close();
            navigate(`/admin/blog/${id}`);
          }}
          onClose={close}
        >
          <p>
            It becomes a new draft with its own pictures.
            {live && dirty && ' Changes you did not send yet are not in it.'}
          </p>
        </Question>
      )}
      {asked === 'versions' && (
        <Versions
          postId={post.id}
          onTake={(version) => {
            session.takeVersion(version);
            close();
          }}
          onClose={close}
        />
      )}
      {asked === 'signIn' && (
        <SignIn
          onClose={close}
          onDone={() => {
            close();
            session.retry().catch(() => {});
          }}
        />
      )}
      {leaves && !savesItself && (
        <Dialog
          title={leavingTitle}
          onClose={() => {
            setStuck(false);
            blocker.reset();
          }}
          actions={
            <>
              {live && lost && !waiting && (
                <button
                  type='button'
                  className='btn is-danger'
                  onClick={() => {
                    session.discard();
                    blocker.proceed();
                  }}
                >
                  Throw them away
                </button>
              )}
              <button
                type='button'
                className='btn'
                onClick={() => {
                  session.keepCopy();
                  if (!live) session.save().catch(() => {});
                  blocker.proceed();
                }}
              >
                Leave
              </button>
              <button
                type='button'
                className='btn is-main'
                onClick={() => {
                  setStuck(false);
                  blocker.reset();
                }}
              >
                Stay here
              </button>
            </>
          }
        >
          {waiting && <p>If you leave now they are missing in the text.</p>}
          {lost && !waiting && <p>If you leave, they are kept on this device and offered when you open the post again.</p>}
          {sum.failed > 0 && <p>{sum.failed === 1 ? 'One picture did not arrive. It stays missing in the text.' : `${sum.failed} pictures did not arrive. They stay missing in the text.`}</p>}
        </Dialog>
      )}
    </div>
  );
};

Writer.propTypes = {
  post: PropTypes.object.isRequired,
  knownTags: PropTypes.arrayOf(PropTypes.string).isRequired,
};

export default Writer;
