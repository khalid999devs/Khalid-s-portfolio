import { caller } from './caller';

const { call, upload } = caller('/api/lab');

/** Everything in the lab in its order, also what is hidden. */
export const listThings = () => call('get', '/admin');
export const createThing = (name) => call('post', '', { data: { name } });
export const saveThing = (id, fields) => call('patch', `/${id}`, { data: fields });
/** `order`: every id once. */
export const orderThings = (order) => call('patch', '/order', { data: { order } });
/** `name` as typed by the owner. The server compares it. */
export const deleteThing = (id, name) => call('delete', `/${id}`, { data: { name } });

export const uploadLabPicture = (id, file, onProgress) => upload(`/${id}/picture`, 'labPicture', file, onProgress);
export const removeLabPicture = (id) => call('delete', `/${id}/picture`);
