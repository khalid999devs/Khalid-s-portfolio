const HOSTS = /^(?:(?:www|m|music)\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be)$/;
const ID = /^[\w-]{11}$/;

/** The id of the video behind a YouTube link, or null. */
export const videoFrom = (typed) => {
  const text = typed.trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^https?:/i.test(text) ? text : `https://${text}`);
    if (!HOSTS.test(url.hostname)) return null;
    const [first, second] = url.pathname.split('/').filter(Boolean);
    const id = url.hostname === 'youtu.be' ? first : first === 'watch' ? url.searchParams.get('v') : ['shorts', 'embed', 'live', 'v'].includes(first) && second;
    return ID.test(id || '') ? id : null;
  } catch {
    return null;
  }
};
