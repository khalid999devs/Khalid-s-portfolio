import { serverOrigin } from '../axios/requests';

export { default as avatarImg } from '/Images/khalid-small.webp';
export { default as projectPlaceholder } from '/Images/project-placeholder.jpg';
export { default as newProjIllustration } from '/Images/newProject.png';
export { default as editProjIllustration } from '/Images/editProject.png';

//About sec
export { default as myPic } from '/Images/About/khalid-ahammed.webp';

/** The public address of the CV, or null when none is uploaded: then there is no button. */
export const resumeUrl = (settings) => {
  const stored = settings?.resume;
  if (typeof stored !== 'string' || stored.trim() === '') return null;
  return `${serverOrigin}/${stored.replace(/^\/+/, '')}`;
};
