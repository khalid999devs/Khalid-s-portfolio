import axios from 'axios';
import { reqs } from './requests';
import { wordsFor } from './words';

const POSTS = '/api/posts';
// A laptop that slept can leave a request open for good.
const LONGEST_WAIT = 60000;

/** What went wrong, in words for the person writing. `status` is 0 without an answer. */
export class PostError extends Error {
  constructor(error) {
    const status = error.response?.status ?? 0;
    super(wordsFor(error));
    this.name = 'PostError';
    this.status = status;
  }
}

const call = async (method, path = '', { data, ...options } = {}) => {
  try {
    const answer = await axios({ method, url: `${POSTS}${path}`, data, timeout: LONGEST_WAIT, ...options });
    return answer.data.result;
  } catch (error) {
    throw new PostError(error);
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

export const listPosts = () => call('get', '/admin');
export const readPost = (id) => call('get', `/admin/${id}`);
export const createPost = () => call('post', '', { data: {} });
export const savePost = (id, fields, options) => call('patch', `/${id}`, { data: fields, ...options });
export const trashPost = (id) => call('delete', `/${id}`);
export const deletePostForGood = (id) => call('delete', `/${id}?forever=1`);

/** A new draft with the same text and its own pictures. */
export const copyPost = (id) => call('post', `/${id}/copy`);
/** In every post. An existing name merges the two, an empty one takes the tag away. */
export const renameTag = (from, to) => call('patch', '/tags', { data: { from, to } });
export const listVersions = (id) => call('get', `/admin/${id}/versions`);
export const readVersion = (id, version) => call('get', `/admin/${id}/versions/${version}`);

export const uploadCover = (id, file, onProgress) => upload(`/${id}/cover`, 'postCover', file, onProgress);

export const uploadPicture = async (id, file, onProgress) => {
  const [picture] = await upload(`/${id}/pictures`, 'postPicture', file, onProgress);
  return picture;
};

export const signIn = async (userName, password) => {
  try {
    // Quiet: a wrong password must not open the sign-in this comes from.
    await axios.post(reqs.ADMIN_LOGIN, { userName, password }, { quiet: true, timeout: LONGEST_WAIT });
  } catch (error) {
    throw new PostError(error);
  }
};
