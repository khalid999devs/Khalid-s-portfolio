import { useCallback, useEffect, useRef, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { deleteMessage, listMessages, mailMessage, saveMessage } from '../../../axios/messages';
import Question from '../../../components/Admin/Blog/Question';
import MessageRow from '../../../components/Admin/Messages/MessageRow';
import MessageStyles from '../../../components/Admin/Messages/MessageStyles';
import Loader from '../../../components/utils/Loader';

const BOXES = [
  ['inbox', 'Inbox', 'Nobody has written yet.'],
  ['archive', 'Archive', 'The archive is empty.'],
  ['held', 'Held back', 'Nothing was held back. Messages that look like spam wait here.'],
];

const withPage = (params, page) => {
  if (page > 1) params.set('page', page);
  else params.delete('page');
  return params;
};

const Messages = () => {
  const { setPageTitle, searchTerm, setSearchTerm } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState('');
  const [asked, setAsked] = useState(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  const [box, , empty] = BOXES.find(([key]) => key === params.get('box')) ?? BOXES[0];
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1);
  const needle = searchTerm.trim();

  const load = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const answer = await listMessages(box, needle, page);
      if (turn !== latest.current) return;
      setList(answer);
      // The last page can empty itself while its messages are moved.
      if (page > answer.pagination.pages) setParams((now) => withPage(now, answer.pagination.pages), { replace: true });
    } catch (error) {
      if (turn !== latest.current) return;
      setNote(error.message);
      setList((was) => was ?? { result: [], pagination: { page: 1, pages: 1 }, totals: {} });
    }
  }, [box, needle, page, setParams]);

  // Work that takes a while ends with the list that is shown by then.
  const refresh = useRef(load);
  useEffect(() => {
    refresh.current = load;
  }, [load]);

  // Another search starts at its first page.
  const searched = useRef(needle);
  useEffect(() => {
    if (searched.current === needle) return;
    searched.current = needle;
    setParams((now) => withPage(now, 1), { replace: true });
  }, [needle, setParams]);

  useEffect(() => setPageTitle('Messages'), [setPageTitle]);
  useEffect(() => {
    const timer = setTimeout(load, needle ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, needle]);

  const go = (next) => {
    setOpen(null);
    setNote('');
    setParams(next, { replace: true });
  };

  const change = (id, fields) =>
    setList((was) => ({ ...was, result: was.result.map((one) => (one.id === id ? { ...one, ...fields } : one)) }));

  const run = async (work) => {
    setBusy(true);
    setNote('');
    try {
      setNote((await work()) || '');
    } catch (error) {
      setNote(error.message);
    }
    setBusy(false);
  };

  const show = (message) => {
    if (open === message.id) {
      setOpen(null);
      return;
    }
    setOpen(message.id);
    if (message.readAt || box !== 'inbox') return;
    change(message.id, { readAt: new Date().toISOString() });
    setList((was) => ({ ...was, totals: { ...was.totals, unread: Math.max(0, was.totals.unread - 1) } }));
    saveMessage(message.id, { read: true }).catch((error) => {
      setNote(error.message);
      refresh.current();
    });
  };

  const move = (message, to) =>
    run(async () => {
      await saveMessage(message.id, { box: to });
      setOpen(null);
      await refresh.current();
      return `The message from ${message.name} is in the ${to} now.`;
    });

  const unread = (message) =>
    run(async () => {
      await saveMessage(message.id, { read: false });
      setOpen(null);
      await refresh.current();
    });

  const mail = (message) =>
    run(async () => {
      const { msg } = await mailMessage(message.id);
      await refresh.current();
      return msg;
    });

  const remove = async () => {
    await deleteMessage(asked.id);
    setAsked(null);
    setOpen(null);
    await refresh.current();
  };

  const counts = { inbox: list?.totals.unread, held: list?.totals.held };
  const pages = list?.pagination.pages ?? 1;
  const turnTo = (next) => go({ ...(box !== 'inbox' && { box }), page: next });

  return (
    <div className='posts'>
      <MessageStyles />
      <div className='posts-head'>
        <div className='tabs' role='group' aria-label='Show'>
          {BOXES.map(([key, label]) => (
            <button key={key} type='button' aria-pressed={box === key} onClick={() => go(key === 'inbox' ? {} : { box: key })}>
              {label}
              {counts[key] > 0 && <small>{counts[key]}</small>}
            </button>
          ))}
        </div>
      </div>

      {/* From md up the search in the top bar does this. */}
      <input
        type='search'
        className='posts-search md:hidden'
        maxLength={200}
        value={searchTerm}
        aria-label='Search messages'
        placeholder='Search names, addresses or words'
        onChange={(event) => setSearchTerm(event.target.value)}
      />

      {note && <p role='status' className='posts-message'>{note}</p>}
      {!list && <Loader classes='min-h-60' />}
      {list?.result.length === 0 && (
        <p className='posts-empty'>{needle ? `Nothing matches “${needle}”.` : empty}</p>
      )}
      {list?.result.length > 0 && (
        <ul className='posts-list'>
          {list.result.map((message) => (
            <MessageRow
              key={message.id}
              message={message}
              open={open === message.id}
              busy={busy}
              onOpen={() => show(message)}
              onMove={(to) => move(message, to)}
              onUnread={() => unread(message)}
              onMail={() => mail(message)}
              onDelete={() => setAsked(message)}
            />
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className='letter-pages'>
          <button type='button' className='btn' disabled={page <= 1} onClick={() => turnTo(page - 1)}>Newer</button>
          <span>Page {page} of {pages}</span>
          <button type='button' className='btn' disabled={page >= pages} onClick={() => turnTo(page + 1)}>Older</button>
        </div>
      )}

      {asked && (
        <Question title='Delete this message?' yes='Delete for good' danger onYes={remove} onClose={() => setAsked(null)}>
          <p>What {asked.name} wrote is gone after this. There is no way back.</p>
        </Question>
      )}
    </div>
  );
};

export default Messages;
