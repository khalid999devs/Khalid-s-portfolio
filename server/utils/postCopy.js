'use strict';

const { copyFile, mkdir } = require('fs/promises');
const { join } = require('path');
const { UPLOADS_ROOT, resolveStoredUploadPath } = require('./uploadPaths');

const FILE = /uploads\/posts\/\d+\/(post(?:Cover|Picture)_[0-9a-f]{32}\.[a-z]+)/g;

/**
 * Copies the files a text or a cover names into the folder of post `id` and
 * returns the same with the new paths. A file that is gone keeps its old path.
 */
const copyFilesTo = async (id, values) => {
  const paths = [...new Set(values.flatMap((value) => String(value ?? '').match(FILE) ?? []))];
  if (paths.length === 0) return values;

  await mkdir(join(UPLOADS_ROOT, 'posts', String(id)), { recursive: true });
  const moved = new Map();
  for (const path of paths) {
    const target = `uploads/posts/${id}/${path.split('/').pop()}`;
    try {
      await copyFile(resolveStoredUploadPath(path), resolveStoredUploadPath(target));
      moved.set(path, target);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return values.map((value) => (value ? value.replace(FILE, (path) => moved.get(path) ?? path) : value));
};

module.exports = { copyFilesTo };
