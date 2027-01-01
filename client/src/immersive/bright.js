/** The same dots share more room on a large screen, so each one gives more light. */
export const brighter = (view) => Math.min(1.8, Math.max(1, view.width / 2000));
