import { serverOrigin } from '../axios/requests';

export { default as avatarImg } from '/Images/avtarImg.png';
export { default as projectPlaceholder } from '/Images/project-placeholder.jpg';
export { default as loadingGif } from '/Images/loading.gif';
export { default as newProjIllustration } from '/Images/newProject.png';
export { default as editProjIllustration } from '/Images/editProject.png';

//About sec
export { default as myPic } from '/Images/About/khalid.webp';

/**
 * Builds the public URL for the resume from the path stored in settings.
 *
 * This replaces a hardcoded `/uploads/assets/Resume_Khalid_Ahammed.pdf`. That
 * constant had to match, exactly, a filename on the server that nothing in the
 * application could change -- so replacing the resume meant shell access, and a
 * rename broke the link silently. Returns null when nothing is uploaded, which
 * is the caller's cue to hide the button rather than link to a 404.
 */
export const resumeUrl = (settings) => {
  const stored = settings?.resume;
  if (typeof stored !== 'string' || stored.trim() === '') return null;
  return `${serverOrigin}/${stored.replace(/^\/+/, '')}`;
};
