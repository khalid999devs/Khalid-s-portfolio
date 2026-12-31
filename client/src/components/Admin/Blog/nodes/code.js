/** What a code block says besides its language: a file name, and lines to look at. */
const attribute = (name) => ({
  default: '',
  parseHTML: (element) => element.getAttribute(`data-${name}`) ?? '',
  renderHTML: (attributes) => (attributes[name] ? { [`data-${name}`]: attributes[name] } : {}),
});

export const codeAttributes = { file: attribute('file'), lines: attribute('lines') };
