import { essence } from './copies.js';
import { stateOf } from './when.js';

// One post while it is being written: what is typed, what the server has, and
// how the two get together. No React in here, tests/blogAdmin.test.mjs runs it.
//
// A draft saves itself after a pause. A published or scheduled post never does,
// its changes wait for "Update". Either way the text is also kept in this
// browser until the server has it.

const FIELDS = ['title', 'summary', 'body', 'cover', 'coverAlt', 'tags', 'publishedAt', 'slug', 'seoTitle', 'seoDescription'];
// The server only trims these, so what is typed stays as it is.
const TYPED = new Set(['title', 'summary', 'body', 'coverAlt', 'tags', 'seoTitle', 'seoDescription']);

const PAUSE = 1500;
const LONGEST_WAIT = 12000;
const COPY_PAUSE = 600;
const RETRIES = [4000, 8000, 15000, 30000];

// Saves that got no answer may have arrived all the same.
const COMPARED = [...TYPED, 'cover'];

const same = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const fieldsOf = (post) => Object.fromEntries(FIELDS.map((field) => [field, post[field]]));

/** The text without pictures that are still on their way, and without empty lines at the end. */
export const tidy = (html) =>
  html.replace(/<figure data-upload="[^"]*">.*?<\/figure>/gs, '').replace(/(?:<p><\/p>)+$/, '');

export const createPostSession = ({ post: opened, save, load, copies, now = Date.now }) => {
  let post = opened;
  let base = fieldsOf(opened);
  let fields = { ...base };
  let readBody = null;
  let bodyIsStale = false;
  let sending = null;
  let failed = false;
  let closed = false;
  // What came back from an older version, until something is typed.
  let taken = null;
  let unanswered = [];
  let tries = 0;
  let firstChange = 0;
  const timers = {};
  const listeners = new Set();
  let state;

  const isLive = () => post.status === 'published';
  const changed = (withSlug) =>
    FIELDS.filter((field) => (withSlug || field !== 'slug') && !same(fields[field], base[field]));
  const isDirty = () => bodyIsStale || changed(true).length > 0;

  const show = (changes = {}) => {
    state = {
      ...state,
      ...changes,
      post,
      fields,
      dirty: isDirty(),
      state: stateOf(post, now()),
      live: isLive(),
    };
    listeners.forEach((listener) => listener());
  };

  // An answer can arrive after the page was left. It starts nothing any more.
  const later = (name, wait, work) => {
    if (closed) return;
    clearTimeout(timers[name]);
    timers[name] = setTimeout(work, wait);
  };
  const stop = (...names) => names.forEach((name) => clearTimeout(timers[name]));

  const pull = () => {
    if (!bodyIsStale || !readBody) return;
    bodyIsStale = false;
    fields = { ...fields, body: tidy(readBody()) };
  };

  const isTaken = () => taken !== null && fields.title === taken.title && essence(fields.body) === essence(taken.body);

  const keepCopy = () => {
    stop('copy');
    pull();
    if (!isDirty()) {
      copies.clear();
      show();
      return;
    }
    const kept = copies.write(fields, now());
    if (kept !== state.kept) show({ kept });
  };

  const saves = () => post.status === 'draft' && state.phase !== 'conflict' && state.phase !== 'signedOut';

  const wait = () => {
    later('copy', COPY_PAUSE, keepCopy);
    if (!saves()) return;
    firstChange ||= now();
    const left = Math.max(0, LONGEST_WAIT - (now() - firstChange));
    later('save', Math.min(PAUSE, left), () => send().catch(() => {}));
  };

  // `failed`: the text goes out again once the reason is gone. What a button
  // did is asked for again, and a published post keeps its changes until then.
  const report = (error, extra) => {
    failed = !extra || !isLive();
    if (error.status === 403 || error.status === 401) return { phase: 'signedOut', message: '' };
    if (error.status === 409) return { phase: 'conflict', message: '' };
    if (error.status && error.status < 500 && error.status !== 429) {
      return { phase: 'error', message: error.message };
    }
    if (extra && (isLive() || !isDirty())) return { phase: 'idle', message: '' };
    if (saves()) {
      later('save', RETRIES[Math.min(tries, RETRIES.length - 1)], () => send().catch(() => {}));
      tries += 1;
    }
    return { phase: 'offline', message: error.message };
  };

  const accept = (result, sent) => {
    const before = base;
    post = result;
    for (const field of FIELDS) {
      if (field in sent.changes && TYPED.has(field)) {
        base = { ...base, [field]: sent.fields[field] };
      } else if (field !== 'body') {
        const waiting = !(field in sent.changes) && !same(sent.fields[field], before[field]);
        const untouched = !waiting && same(fields[field], sent.fields[field]);
        base = { ...base, [field]: result[field] };
        if (untouched) fields = { ...fields, [field]: result[field] };
      }
    }
  };

  /** The version on the server, if it is one this page sent without hearing back. */
  const ownVersion = async () => {
    if (unanswered.length === 0) return false;
    const latest = await load(post.id);
    const sent = unanswered.find(({ fields: mine, changes }) =>
      COMPARED.every((field) => essence(latest[field]) === essence((field in changes ? mine : base)[field]))
    );
    unanswered = [];
    if (sent) accept(latest, sent);
    return Boolean(sent);
  };

  const transmit = async (extra, only) => {
    const before = { phase: state.phase, message: state.message };
    stop('save');
    pull();
    const names = only ? [] : changed(isLive() || Boolean(extra?.status));
    const changes = Object.fromEntries(names.map((field) => [field, fields[field]]));
    if (names.length === 0 && !extra) {
      show({ phase: 'idle', message: '' });
      return post;
    }

    const sent = { fields, changes };
    show({ phase: 'saving', message: '' });
    try {
      accept(await save(post.id, { ...changes, ...extra, updatedAt: post.updatedAt }), sent);
    } catch (error) {
      if (!error.status || error.status >= 500) unanswered.push(sent);
      if (error.status === 409 && (await ownVersion().catch(() => false))) return transmit(extra, only);
      show(only ? before : report(error, extra));
      keepCopy();
      if (only && isDirty()) wait();
      throw error;
    }

    failed = false;
    unanswered = [];
    tries = 0;
    firstChange = 0;
    show({ phase: 'idle', message: '', savedAt: now() });
    keepCopy();
    if (isDirty()) wait();
    return post;
  };

  /** One request at a time: each starts from the version the one before returned. */
  const send = (extra, only) => {
    const next = (sending ?? Promise.resolve()).catch(() => {}).then(() => transmit(extra, only));
    sending = next;
    const done = () => {
      if (sending === next) sending = null;
    };
    next.then(done, done);
    return next;
  };

  /** Goes on from another version. What was not changed here is taken from it. */
  const moveTo = (latest, mine) => {
    const theirs = fieldsOf(latest);
    fields = Object.fromEntries(
      FIELDS.map((field) => [field, mine && !same(fields[field], base[field]) ? fields[field] : theirs[field]])
    );
    post = latest;
    base = theirs;
    failed = false;
  };

  state = {
    phase: 'idle',
    message: '',
    savedAt: null,
    kept: true,
    offered: copies.newest(base),
    // Goes up when the text changed other than by typing, so the editor reads it again.
    bodyVersion: 0,
  };
  show();

  return {
    get: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** How to read the text from the editor. Its own way of writing it becomes the base. */
    attach: (reader) => {
      readBody = reader;
      if (bodyIsStale || !same(fields.body, base.body)) return;
      const body = tidy(reader());
      base = { ...base, body };
      fields = { ...fields, body };
      show();
    },

    change: (changes) => {
      fields = { ...fields, ...changes };
      show(state.phase === 'error' ? { phase: 'idle', message: '' } : {});
      wait();
    },

    // The text is read later, not on every key.
    bodyChanged: () => {
      const before = isDirty();
      bodyIsStale = true;
      if (state.phase === 'error') show({ phase: 'idle', message: '' });
      else if (!before) show();
      wait();
    },

    /** The text as it is now, for word counts and previews. */
    body: () => {
      pull();
      return fields.body;
    },

    /** Saves a draft now, or sends the changes of a published post. */
    save: () => send(),
    act: (extra) => send(extra),

    /** The address of a draft is saved alone, so a taken one never holds back the text. */
    setAddress: async (slug) => {
      if (isLive()) {
        fields = { ...fields, slug: slug || base.slug };
        show();
        wait();
        return;
      }
      await send({ slug }, true);
    },

    /** Sends the text that did not get through, for example after signing in. */
    retry: () => {
      const again = failed;
      show({ phase: 'idle', message: '' });
      return again ? send() : Promise.resolve(post);
    },

    keepMine: async () => {
      pull();
      moveTo(await load(post.id), true);
      show({ phase: 'idle', message: '', bodyVersion: state.bodyVersion + 1 });
      // A published post waits for "Update" again, now over the newer version.
      if (!isLive()) await send();
    },

    takeTheirs: async () => {
      pull();
      const latest = await load(post.id);
      const offered = copies.setAside(fields, now());
      copies.clear();
      moveTo(latest, false);
      stop('save', 'copy');
      show({ phase: 'idle', message: '', offered, bodyVersion: state.bodyVersion + 1 });
    },

    restoreCopy: () => {
      const { offered } = state;
      if (!offered) return;
      pull();
      const unsent = isDirty() && !isTaken() ? copies.setAside(fields, now()) : null;
      copies.remove(offered);
      fields = { ...fields, ...offered.fields, ...(isLive() ? {} : { slug: fields.slug }) };
      show({ offered: unsent, bodyVersion: state.bodyVersion + 1 });
      wait();
    },

    /** An older text comes back. The one that was here is offered as a copy. */
    takeVersion: ({ title, body }) => {
      pull();
      const offered = (isTaken() && state.offered) || copies.setAside(fields, now());
      fields = { ...fields, title, body };
      taken = { title, body };
      show({ offered, bodyVersion: state.bodyVersion + 1 });
      wait();
    },

    dropCopy: () => {
      if (state.offered) copies.remove(state.offered);
      show({ offered: null });
    },

    /** Leaves everything as the server has it. */
    discard: () => {
      stop('save', 'copy');
      bodyIsStale = false;
      fields = { ...base };
      copies.clear();
      show();
    },

    keepCopy,

    dispose: () => {
      if (isDirty()) keepCopy();
      closed = true;
      stop('save', 'copy');
      listeners.clear();
    },
  };
};
