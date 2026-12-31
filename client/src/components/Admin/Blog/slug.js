// The address the server makes from a title, shown before it is saved.
// The same steps as server/utils/slugify.js, tests/blogAdmin.test.mjs compares them.

const LENGTH = 100;

export const slugify = (text) => {
  const slug = String(text ?? '')
    .normalize('NFKD')
    .replace(/[\p{M}'’]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= LENGTH) return slug;
  return slug.slice(0, LENGTH + 1).replace(/-[^-]*$/, '').slice(0, LENGTH);
};
