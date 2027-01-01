'use strict';

const { unlinkSync } = require('fs');
const { resolveStoredUploadPath } = require('../utils/uploadPaths');

/**
 * Removes the files of a failed request: multer writes them before any
 * controller runs. A successful request never comes here.
 */
const collectFiles = (req) => {
  if (Array.isArray(req.files)) return req.files;
  if (req.files && typeof req.files === 'object') {
    return Object.values(req.files).flat();
  }
  return req.file ? [req.file] : [];
};

const cleanupUploads = (req) => {
  for (const file of collectFiles(req)) {
    // `absolutePath` is set once the file has been identified and renamed;
    // before that, `file.path` is still the absolute temporary name.
    const target = file.absolutePath || resolveStoredUploadPath(file.path) || file.path;
    try {
      unlinkSync(target);
    } catch {
      // Already removed, or never written. Either way there is nothing to do.
    }
  }
};

module.exports = cleanupUploads;
module.exports.collectFiles = collectFiles;
