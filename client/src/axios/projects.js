import axios from 'axios';
import { reqs } from './requests';
import { wordsFor } from './words';

/** What the server said, or an Error with words to show. */
const call = async (method, url, data) => {
  try {
    return (await axios({ method, url, data })).data;
  } catch (error) {
    throw new Error(wordsFor(error), { cause: error });
  }
};

// With `withHidden` the server refuses a visitor instead of leaving them out.
export const listProjects = () =>
  call('post', reqs.GET_PROJECT, { mode: 'all', withHidden: true }).then(({ result }) => result);
export const readProject = (projectId) =>
  call('post', reqs.GET_PROJECT, { mode: 'single', projectId, withHidden: true }).then(({ result }) => result);

/** `name` is the title as typed by the owner. The server compares it. */
export const deleteProject = (id, name) => call('delete', `${reqs.DELETE_PROJECT}/${id}`, { name });
export const reorderProjects = (projectOrders) => call('patch', reqs.REORDER_PROJECTS, { projectOrders });
export const hideProject = (id, hidden) => call('patch', `${reqs.EDIT_PROJECT_INFOS}/${id}`, { hidden });

/** `list` is videos, thumbnailContents or sliderContents, `order` the ids of its items. */
export const orderProjectMedia = (id, list, order) =>
  call('patch', `/api/projects/order-contents/${id}`, { mode: list, order }).then(({ result }) => result);

export const listCategories = () => call('post', reqs.GET_PROJECT, { mode: 'cat' }).then(({ result }) => result);
export const createProject = (data) => call('post', reqs.CREATE_PROJECT, data);
export const editProject = (id, data) => call('patch', `${reqs.EDIT_PROJECT_INFOS}/${id}`, data);

export const uploadProjectMedia = (id, list, files) => {
  const data = new FormData();
  data.append('mode', list);
  files.forEach((file) => data.append(list, file));
  return call('patch', `${reqs.EDIT_PROJECT_CONTENTS}/${id}`, data);
};

export const removeProjectMedia = (id, list, contentId) =>
  call('patch', `${reqs.DELETE_PROJECT_CONTENTS}/${id}`, { mode: list, contentId });
