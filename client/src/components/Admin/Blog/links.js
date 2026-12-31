const MAIL = /^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/;

/** What somebody types as a link, as a full address. Null when it is none. */
export const linkFrom = (typed) => {
  const text = typed.trim();
  if (!text || /\s/.test(text)) return null;
  if (MAIL.test(text)) return `mailto:${text}`;
  const full = /^(?:https?|mailto):/i.test(text) ? text : `https://${text.replace(/^\/+/, '')}`;
  try {
    const url = new URL(full);
    if (url.protocol === 'mailto:') return full;
    const isPlace = url.hostname.includes('.') || url.hostname === 'localhost';
    return ['http:', 'https:'].includes(url.protocol) && isPlace ? full : null;
  } catch {
    return null;
  }
};
