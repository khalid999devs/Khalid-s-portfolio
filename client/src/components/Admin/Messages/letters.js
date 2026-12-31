// A stored message in words, for the panel.

const BUILDING = { app: 'a mobile app', web: 'a website or web app', ai: 'something with AI', unsure: 'not sure yet' };

export const aboutOf = ({ kind, role, company }) => {
  if (kind === 'role') return ['wants to hire you', role && `as ${role}`, company && `at ${company}`].filter(Boolean).join(' ');
  return kind === 'project' ? 'wants to start a project' : 'says hi';
};

/** What else they picked. Rows of name and value. */
export const factsOf = ({ email, company, role, terms, building }) =>
  [
    ['Email', email],
    ['Company', company],
    ['Role', role],
    ['Work', terms],
    ['Wants', building && building.split(',').map((id) => BUILDING[id] || id).join(', ')],
  ].filter(([, value]) => value);

const SUBJECTS = { role: 'About the role', project: 'About your project', other: 'Your message' };

/** Opens the mail program with the answer started and their words below it. */
export const answerLink = ({ kind, name, email, message }) => {
  const quoted = message.slice(0, 1200).replace(/^/gm, '> ');
  const body = `Hi ${name.split(' ')[0]},\n\n\n\n${quoted}${message.length > 1200 ? ' …' : ''}`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(SUBJECTS[kind])}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
};

export const MAIL_WORDS = {
  waiting: 'Not in your mail yet',
  failed: 'Never reached your mail',
  off: 'Not mailed',
};
