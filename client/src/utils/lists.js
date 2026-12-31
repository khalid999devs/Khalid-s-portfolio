// Lists of the admin panel that are put in order and filled with files.
// No imports: the tests load this file in plain Node.

export const movedTo = (items, from, to) => {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** `items` in the order of `ids`. One without a place there stays, at the end. */
export const inOrder = (items, ids) => {
  const place = ({ id }) => (ids.includes(id) ? ids.indexOf(id) : ids.length);
  return [...items].sort((a, b) => place(a) - place(b));
};

/**
 * Sends the order of a list after each move. Two at once could arrive in the
 * wrong order, so each waits for the one before, and only the newest goes out.
 * A refused one rejects with `saved`, the last order the server has.
 */
export const createOrders = (send) => {
  const running = new Map();
  return async (list, ids, before) => {
    if (running.has(list)) {
      running.get(list).next = ids;
      return;
    }
    const line = { next: ids };
    running.set(list, line);
    let saved = before;
    try {
      while (line.next) {
        const sent = line.next;
        line.next = null;
        try {
          await send(list, sent);
          saved = sent;
        } catch (error) {
          if (!line.next) throw Object.assign(error, { saved });
        }
      }
    } finally {
      running.delete(list);
    }
  };
};

/**
 * Sends files one after another. A refused one does not stop the others, a lost
 * connection does. Resolves to the files that are left and the first reason.
 */
export const uploadEach = async (files, send) => {
  let wrong = null;
  const left = [];
  for (const [at, file] of files.entries()) {
    try {
      await send(file, at);
    } catch (error) {
      wrong ??= error;
      left.push(file);
      if (!error.cause?.response) return { left: [...left, ...files.slice(at + 1)], wrong };
    }
  }
  return { left, wrong };
};
