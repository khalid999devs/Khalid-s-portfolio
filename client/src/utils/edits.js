// Text typed in the admin panel that is not saved yet. It is kept apart from
// what the server said, field by field, so a refresh never replaces it.
// No imports: the tests load this file in plain Node.

const same = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);

/** `edits` after a change. `next` is a function of the shown values, like a state updater. */
export const edited = (edits, saved, next) => {
  const now = { ...saved, ...edits };
  const changed = Object.entries(next(now)).filter(([field, value]) => value !== now[field]);
  return { ...edits, ...Object.fromEntries(changed) };
};

export const hasEdits = (edits, saved) =>
  Object.entries(edits).some(([field, value]) => !same(value, saved?.[field]));

/** `edits` without what was just saved. A field typed in since then stays. */
export const settled = (edits, sent) =>
  Object.fromEntries(
    Object.entries(edits).filter(([field, value]) => !(field in sent && same(value, sent[field])))
  );
