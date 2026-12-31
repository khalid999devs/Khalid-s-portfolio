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
  let failed = null;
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

  const later = (name, wait, work) => {
    clearTimeout(timers[name]);
    timers[name] = setTimeout(work, wait);
  };
  const stop = (...names) => names.forEach((name) => clearTimeout(timers[name]));

  const pull = () => {
    if (!bodyIsStale || !readBody) return;
    bodyIsStale = false;
    fields = { ...fields, body: tidy(readBody()) };
  };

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

  // `failed` is what to do again once the reason is gone.
  const report = (error, extra) => {
    failed = { extra };
    if (error.status === 403 || error.status === 401) return { phase: 'signedOut', message: '' };
    if (error.status === 409) return { phase: 'conflict', message: '' };
    if (error.status && error.status < 500 && error.status !== 429) {
      return { phase: 'error', message: error.message };
    }
    // Only a draft tries again by itself, publishing is a decision.
    if (!extra && saves()) {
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

  const transmit = async (extra, only) => {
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
      if (only) show({ phase: 'idle' });
      else show(report(error, extra));
      keepCopy();
      throw error;
    }

    failed = null;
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
    failed = null;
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

    /** Again what failed, for example after signing in. */
    retry: () => {
      if (!failed) return Promise.resolve(post);
      show({ phase: 'idle', message: '' });
      return send(failed.extra);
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
      copies.remove(offered);
      fields = { ...fields, ...offered.fields, ...(isLive() ? {} : { slug: fields.slug }) };
      bodyIsStale = false;
      show({ offered: null, bodyVersion: state.bodyVersion + 1 });
      wait();
    },

    /** An older text comes back. The one that was here is offered as a copy. */
    takeVersion: ({ title, body }) => {
      pull();
      const offered = copies.setAside(fields, now());
      fields = { ...fields, title, body };
      bodyIsStale = false;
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
      stop('save', 'copy');
      listeners.clear();
    },
  };
};
