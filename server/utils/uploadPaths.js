'use strict';

const { resolve, isAbsolute, sep, normalize } = require('path');

/**
 * Where uploaded files live. Stored values are relative ("uploads/projects/x/y.png"),
 * so a dump restores on any host; only this file turns them into a path.
 *
 * UPLOADS_DIR can point outside the application folder, where no deploy can
 * touch the files.
 */
const UPLOADS_ROOT = resolve(
  process.env.UPLOADS_DIR || resolve(__dirname, '..', 'uploads')
);

/**
 * Resolves a stored path to an absolute path inside the uploads root, or null
 * if it does not belong there.
 *
 * This is the containment boundary: what comes out of here is read and deleted.
 */
const resolveStoredUploadPath = (storedPath) => {
  if (typeof storedPath !== 'string') return null;

  const trimmed = storedPath.trim();
  if (trimmed === '') return null;

  // A NUL byte truncates the path at the syscall boundary on some platforms.
  if (trimmed.includes('\0')) return null;

  // Stored values are URL-style. A backslash means either a Windows path or an
  // attempt to sidestep separator checks; neither is a value we wrote.
  if (trimmed.includes('\\')) return null;

  if (isAbsolute(trimmed)) return null;

  // Values are stored with the "uploads/" prefix, but the root may have been
  // relocated via UPLOADS_DIR, so join on the remainder rather than assuming
  // the root's own directory name.
  const withoutPrefix = trimmed.replace(/^uploads\//, '');
  const candidate = resolve(UPLOADS_ROOT, normalize(withoutPrefix));

  if (candidate !== UPLOADS_ROOT && !candidate.startsWith(UPLOADS_ROOT + sep)) {
    return null;
  }

  return candidate;
};

module.exports = { UPLOADS_ROOT, resolveStoredUploadPath };
