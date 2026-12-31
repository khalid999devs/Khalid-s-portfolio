import { serverOrigin } from '../axios/requests';

export class HttpError extends Error {
  constructor(status, data) {
    super(data?.msg || `Request failed with status ${status}`);
    this.name = 'HttpError';
    this.status = status;
    this.data = data;
  }
}

// A lost connection says nothing for minutes, and the page would wait as long.
const LONGEST_MS = 20000;

// What the public pages used axios for: JSON out, JSON back, reject on a non-2xx.
export const request = async (path, { method = 'GET', body, signal } = {}) => {
  const response = await fetch(`${serverOrigin}${path}`, {
    method,
    // Same as axios.defaults.withCredentials in axios/global.js.
    credentials: 'include',
    signal: signal ?? AbortSignal.timeout?.(LONGEST_MS),
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => undefined);
  if (!response.ok) throw new HttpError(response.status, data);
  // Cut off on the way, or the page of a network that wants a login.
  if (data === undefined) throw new Error('The answer cannot be read');
  return data;
};
