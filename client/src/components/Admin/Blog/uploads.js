import { uploadPicture } from '../../../axios/posts';
import { pictureProblem, shrinkPicture } from './shrink';

// Pictures on their way to the server. The text only holds the number of an
// upload until it is there, so writing goes on meanwhile.

const AT_ONCE = 2;
// A slow site must not hold up the pictures behind it.
const PATIENCE = 30000;

const jobs = new Map();
const listeners = new Set();
const queue = [];
let running = 0;
let lastId = 0;
let sum = { going: 0, failed: 0 };

const tell = () => {
  const states = [...jobs.values()];
  const going = states.filter((job) => job.shown && ['waiting', 'sending'].includes(job.state)).length;
  const failed = states.filter((job) => job.shown && job.state === 'failed').length;
  if (going !== sum.going || failed !== sum.failed) sum = { going, failed };
  listeners.forEach((listener) => listener());
};

const set = (id, changes) => {
  const job = jobs.get(id);
  if (!job) return;
  jobs.set(id, { ...job, ...changes });
  tell();
};

/** A picture named by its address, for example in a text copied from a web page. */
const fetchFile = async (source) => {
  try {
    const answer = await fetch(source, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(PATIENCE) });
    if (!answer.ok) throw new Error(answer.status);
    const blob = await answer.blob();
    return new File([blob], 'picture', { type: blob.type });
  } catch {
    throw new Error('This picture could not be copied along. Save it and add it here.');
  }
};

const work = async (id) => {
  const { postId, source } = jobs.get(id);
  try {
    let { file } = jobs.get(id);
    if (!file) {
      file = await fetchFile(source);
      const problem = pictureProblem(file);
      if (problem) throw new Error(problem);
      // The page was left meanwhile.
      if (!jobs.has(id)) return;
      set(id, { file, preview: URL.createObjectURL(file) });
    }
    const ready = await shrinkPicture(file);
    set(id, { state: 'sending' });
    const picture = await uploadPicture(postId, ready, (progress) => set(id, { progress }));
    set(id, { state: 'done', progress: 1, picture });
  } catch (error) {
    set(id, { state: 'failed', message: error.message, again: error.status !== 400 && Boolean(jobs.get(id)?.file) });
  }
};

const next = () => {
  while (running < AT_ONCE && queue.length) {
    const id = queue.shift();
    running += 1;
    work(id).finally(() => {
      running -= 1;
      next();
    });
  }
};

const add = (job) => {
  lastId += 1;
  const id = `${Date.now().toString(36)}-${lastId}`;
  jobs.set(id, { state: 'waiting', progress: 0, message: '', again: false, shown: false, ...job });
  queue.push(id);
  // After the text holds it.
  setTimeout(next, 0);
  return id;
};

export const startUpload = (postId, file) => add({ postId, file, preview: URL.createObjectURL(file) });
export const startCopy = (postId, source) => add({ postId, source });

export const uploads = {
  subscribe: (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: (id) => jobs.get(id),
  sum: () => sum,
  /** Only pictures that stand in the text count as missing. */
  show: (id, shown) => {
    if (jobs.has(id)) set(id, { shown });
  },
  retry: (id) => {
    if (jobs.get(id)?.state !== 'failed') return;
    set(id, { state: 'waiting', progress: 0, message: '' });
    queue.push(id);
    next();
  },
  /** On leaving the page. What still runs ends on its own. */
  clear: () => {
    jobs.forEach(({ preview }) => preview && URL.revokeObjectURL(preview));
    jobs.clear();
    queue.length = 0;
    tell();
  },
};
