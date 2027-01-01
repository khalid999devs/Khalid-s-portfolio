'use strict';

const multer = require('multer');
const { mkdirSync } = require('fs');
const { randomBytes } = require('crypto');
const { resolve, join } = require('path');
const { UPLOADS_ROOT } = require('../utils/uploadPaths');
const { RESUME_FIELD } = require('../utils/mediaTypes');

/**
 * Storage for the one resume of the site. Apart from `uploadFile`, which needs a
 * project id. The name is random and the ending is set by `validateUploads`, and
 * a new name means that no cache answers with the old resume.
 */

// A resume is a document, not media. 10 MB is generous for one and keeps the
// endpoint from being a general-purpose file drop.
const MAXIMUM_RESUME_BYTES = 10 * 1024 * 1024;

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname !== RESUME_FIELD) {
      cb(new Error(`Unexpected upload field "${file.fieldname}".`));
      return;
    }

    const target = resolve(join(UPLOADS_ROOT, 'assets'));
    try {
      mkdirSync(target, { recursive: true });
    } catch (error) {
      cb(error);
      return;
    }

    cb(null, target);
  },

  filename: (req, file, cb) => {
    cb(null, `${RESUME_FIELD}_${randomBytes(16).toString('hex')}.upload`);
  },
});

const uploadResume = multer({
  storage,
  // As in uploadFile: the name is UTF-8, and this one becomes the download name.
  defParamCharset: 'utf8',
  limits: {
    fileSize: MAXIMUM_RESUME_BYTES,
    files: 1,
    fields: 8,
    parts: 9,
    headerPairs: 32,
  },
  fileFilter: (req, file, cb) => {
    if (file.fieldname !== RESUME_FIELD) {
      cb(new Error(`Unexpected upload field "${file.fieldname}".`));
      return;
    }
    cb(null, true);
  },
});

module.exports = uploadResume;
