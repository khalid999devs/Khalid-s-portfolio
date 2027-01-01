'use strict';

const { lstatSync, unlinkSync } = require('fs');
const { resolveStoredUploadPath } = require('./uploadPaths');

/**
 * Deletes a stored media file, and only a stored media file.
 *
 * Returns whether a file was removed, so callers can log a miss instead of
 * assuming success.
 */
const deleteFile = (storedPath) => {
  const target = resolveStoredUploadPath(storedPath);
  if (!target) return false;

  try {
    // lstat, not stat: a symlink inside the uploads root must not be followed
    // out of it. Unlinking the link itself is fine; following it is not.
    const stats = lstatSync(target);
    if (!stats.isFile()) return false;

    unlinkSync(target);
    return true;
  } catch (error) {
    // A file that is already gone is the desired end state, not a failure.
    if (error.code === 'ENOENT') return false;
    throw error;
  }
};

/** Files that a saved row no longer names. Never throws: the change itself is done. */
const deleteQuietly = (paths) => {
  for (const path of paths) {
    try {
      deleteFile(path);
    } catch (error) {
      console.error(`[${new Date().toISOString()}] replaced media not removed: ${path} ->`, error.message);
    }
  }
};

module.exports = deleteFile;
module.exports.deleteQuietly = deleteQuietly;
