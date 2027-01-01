'use strict';

const multer = require('multer');
const { mkdirSync } = require('fs');
const { randomBytes } = require('crypto');
const { join } = require('path');
const { BadRequestError } = require('../errors');
const { UPLOADS_ROOT } = require('../utils/uploadPaths');
const parsePostId = require('../utils/projectId');

// Pictures of a blog post, in uploads/posts/<id>/, and those of the coding lab,
// in uploads/lab/<id>/. The same rules as uploadFile.js: the folder comes from
// the id in the route, the name is random, and validateUploads gives the
// extension once it has read the file.

const MAXIMUM_PICTURE_BYTES = 20 * 1024 * 1024;

const storage = (field, folder) =>
  multer.diskStorage({
    destination: (req, file, cb) => {
      const id = parsePostId(req.params?.id);
      if (id === null) {
        cb(new BadRequestError('A valid id is required.'));
        return;
      }
      const target = join(UPLOADS_ROOT, folder, String(id));
      try {
        mkdirSync(target, { recursive: true });
      } catch (error) {
        cb(error);
        return;
      }
      cb(null, target);
    },
    filename: (req, file, cb) => {
      cb(null, `${field}_${randomBytes(16).toString('hex')}.upload`);
    },
  });

/** Takes up to `count` files of one field. */
const uploadPost = (field, count, folder = 'posts') =>
  multer({
    storage: storage(field, folder),
    defParamCharset: 'utf8',
    limits: {
      fileSize: MAXIMUM_PICTURE_BYTES,
      files: count,
      fields: 4,
      parts: count + 4,
      headerPairs: 64,
    },
  }).array(field, count);

module.exports = uploadPost;
