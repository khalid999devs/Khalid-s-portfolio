// The API's neutral rows under the names the About page uses.
// No imports: the tests load this file in plain Node.

/**
 * `written` are the lists in Constants. They stand in only while nothing is
 * known. Once there is an answer, an empty section is one the owner emptied.
 */
export const aboutLists = ({ experience, achievement, education }, answered, written) => {
  if (!answered && !experience.length && !achievement.length && !education.length) return written;
  return {
    experience: experience.map(({ title, subtitle, period, link }) => ({ company: title, designation: subtitle, date: period, link })),
    achievements: achievement.map(({ title, subtitle, period, link }) => ({ title, from: subtitle, date: period, link })),
    education: education.map(({ title, subtitle, period }) => ({ degree: title, institute: subtitle, date: period })),
  };
};
