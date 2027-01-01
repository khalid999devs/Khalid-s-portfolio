// What search engines and chats say about a page the owner wrote.
// The same as in server/utils/pages/tags.js. No aliases: the build loads it in plain Node.
import { described, projectTitle } from '../Constants/routes.js';
import { withoutTags } from './present.js';

export const projectDescription = (project) =>
  described(withoutTags(project.overview).trim() || projectTitle(project), 'A project by Khalid Ahammed: what it does and how it was built.');
export const postDescription = ({ seoDescription, summary, body }) =>
  described(seoDescription || summary || withoutTags(body), 'A post from the blog of Khalid Ahammed about mobile, web, system design and AI.');
