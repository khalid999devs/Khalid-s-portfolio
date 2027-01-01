import axios from 'axios';
import { RequestError } from './caller';

// Not in requests.js: the Upwork copy ships that file and knows no contact page.
const MESSAGES = '/api/messages';

const call = async (method, path = '', options = {}) => {
  try {
    return (await axios({ method, url: `${MESSAGES}${path}`, ...options })).data;
  } catch (error) {
    throw new RequestError(error);
  }
};

export const listMessages = (box, q, page) => call('get', '', { params: { box, page, ...(q && { q }) } });
export const saveMessage = (id, data) => call('patch', `/${id}`, { data });
export const mailMessage = (id) => call('post', `/${id}/mail`, { data: {} });
export const deleteMessage = (id) => call('delete', `/${id}`);
