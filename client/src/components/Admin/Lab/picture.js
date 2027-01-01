import { reqFileWrapper } from '../../../axios/requests';

/** What the site shows for it: the upload, or the drawing of that part of the home page. */
export const pictureOf = ({ picture, builtin }) => (picture ? reqFileWrapper(picture) : builtin ? `/lab/${builtin}.webp` : null);
