// States and dates of a post, in the time of the person writing.

export const isAhead = (date, now = Date.now()) => Boolean(date) && new Date(date).getTime() > now;

export const stateOf = ({ status, publishedAt }, now) => {
  if (status !== 'published') return status;
  return isAhead(publishedAt, now) ? 'scheduled' : 'published';
};

export const STATE_NAMES = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  published: 'Published',
  trash: 'In the trash',
};

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

export const dayOf = (value) => DAY.format(new Date(value));
export const dayOrToday = (value) => dayOf(value || Date.now());
export const timeOf = (value) => TIME.format(new Date(value));

/** '14:32' for today, '3 Jan 2027, 14:32' otherwise. */
export const momentOf = (value) =>
  dayOf(value) === dayOf(Date.now()) ? timeOf(value) : `${dayOf(value)}, ${timeOf(value)}`;

/** The value of a datetime-local field. */
export const toField = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export const fromField = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
};

export const zoneName = () => Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ');

/** The date line of a post in the list. */
export const dateLine = (post) => {
  const state = stateOf(post);
  if (state === 'published') return dayOf(post.publishedAt);
  if (state === 'scheduled') return `Goes live ${momentOf(post.publishedAt)}`;
  if (state === 'trash') return `Deleted ${momentOf(post.updatedAt)}`;
  return `Edited ${momentOf(post.updatedAt)}`;
};
