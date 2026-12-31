import axios from 'axios';
import { reqs } from './requests';

/** Admin: replace the stored resume. `file` is a File from an input or drop. */
export const uploadResume = async (file) => {
  const form = new FormData();
  form.append('resume', file);

  const { data } = await axios.patch(reqs.UPLOAD_RESUME, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    withCredentials: true,
  });
  return data;
};

/** Admin: remove the stored resume. */
export const deleteResume = async () => {
  const { data } = await axios.delete(reqs.DELETE_RESUME, {
    withCredentials: true,
  });
  return data;
};
