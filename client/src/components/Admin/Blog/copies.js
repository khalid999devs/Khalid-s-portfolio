// Text that is not on the server yet, kept in this browser. Every open tab has
// its own copy, so two tabs never overwrite each other here either.

const PREFIX = 'post-copy:';

/** The parts of a text that matter: the server writes the same post a little differently. */
export const essence = (html) =>
  String(html ?? '')
    .replace(/<img\b[^>]*?src="([^"]*)"(?: alt="([^"]*)")?[^>]*>/g, '<img $1 $2>')
    .replace(/<\/?p>|<figcaption><\/figcaption>|\s+/g, ' ')
    .replace(/ +(?=<)|(?<=>) +/g, '')
    .trim();

const sameValue = (field, a, b) =>
  field === 'body' ? essence(a) === essence(b) : JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export const createCopies = (storage, id, tab) => {
  const own = `${PREFIX}${id}:${tab}`;

  const all = () => {
    const found = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key?.startsWith(`${PREFIX}${id}:`)) continue;
      try {
        found.push({ ...JSON.parse(storage.getItem(key)), key });
      } catch {
        // Not a copy this version can read.
      }
    }
    return found.sort((a, b) => b.at - a.at);
  };

  return {
    /** False when the browser refused, for example with its storage full. */
    write: (fields, at) => {
      try {
        storage.setItem(own, JSON.stringify({ fields, at }));
        return true;
      } catch {
        return false;
      }
    },
    /** Kept until somebody decides, also when this tab saves something else. */
    setAside: (fields, at) => {
      const key = `${own}:aside:${at}`;
      try {
        storage.setItem(key, JSON.stringify({ fields, at }));
      } catch {
        // Then it lives as long as the page.
      }
      return { fields, at, key };
    },
    clear: () => storage.removeItem(own),
    remove: ({ key }) => storage.removeItem(key),
    /** The newest copy that says something else than `fields`. Equal ones are removed. */
    newest: (fields) =>
      all().find((copy) => {
        if (!copy.fields) return false;
        const differs = Object.entries(copy.fields).some(([field, value]) => !sameValue(field, value, fields[field]));
        if (!differs) storage.removeItem(copy.key);
        return differs;
      }) ?? null,
  };
};
