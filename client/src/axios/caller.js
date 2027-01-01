import axios from 'axios';
import { wordsFor } from './words';

// A laptop that slept can leave a request open for good.
export const LONGEST_WAIT = 60000;

/** What went wrong, in words for the person in front of it. `status` is 0 without an answer. */
export class RequestError extends Error {
  constructor(error) {
    super(wordsFor(error));
    this.name = 'RequestError';
    this.status = error.response?.status ?? 0;
  }
}

/** The requests of one part of the API. Both resolve to its result. */
export const caller = (base) => {
  const call = async (method, path = '', { data, ...options } = {}) => {
    try {
      const answer = await axios({ method, url: `${base}${path}`, data, timeout: LONGEST_WAIT, ...options });
      return answer.data.result;
    } catch (error) {
      throw new RequestError(error);
    }
  };

  const upload = (path, field, file, onProgress) => {
    const data = new FormData();
    data.append(field, file, file.name || 'picture');
    return call('post', path, {
      data,
      // A long picture on a slow line shows its progress instead.
      timeout: 0,
      onUploadProgress: ({ loaded, total }) => onProgress?.(total ? loaded / total : 0),
    });
  };

  return { call, upload };
};
