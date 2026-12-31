import { HttpError, request } from '../../api/http';
import { answersOf, tookSince } from './answers';

const LONGEST_MS = 20000;

const newKey = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
};

// The same words keep their key, so a second try after a lost answer is not a
// second message.
let last = { words: '', key: '' };

/**
 * Resolves to { sent: true }, or to why it did not go. `why` is 'field',
 * 'often', 'offline' or 'server'.
 */
export const sendLetter = async (kind, draft, since) => {
  const answers = answersOf(kind, draft);
  const words = JSON.stringify(answers);
  if (last.words !== words) last = { words, key: newKey() };
  try {
    const answer = await request('/api/messages', {
      method: 'POST',
      body: { ...answers, key: last.key, took: tookSince(since) },
      signal: AbortSignal.timeout?.(LONGEST_MS),
    });
    // The login page of a public network also answers with 200.
    if (!answer?.succeed) return { why: 'server' };
    last = { words: '', key: '' };
    return { sent: true };
  } catch (error) {
    if (!(error instanceof HttpError)) return { why: navigator.onLine === false ? 'offline' : 'server' };
    if (error.status === 429) return { why: 'often' };
    if (error.status === 400 && error.data?.field) return { why: 'field', field: error.data.field };
    return { why: 'server' };
  }
};
