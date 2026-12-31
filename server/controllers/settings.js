const { settings } = require('../models');
const { BadRequestError, ConflictError, NotFoundError } = require('../errors');
const { existsSync, unlinkSync } = require('fs');
const { resolveStoredUploadPath } = require('../utils/uploadPaths');

const MOST_BYTES = 65_535; // a TEXT column

/**
 * The groups of technologies for storage, each a list of names. Blank names are
 * left out: a public page cannot draw them. The others stay as they are.
 */
const encodeTechnologies = (groups) => {
  if (!groups || typeof groups !== 'object' || Array.isArray(groups)) {
    throw new BadRequestError('Technologies must be lists of names, one per group.');
  }

  const kept = Object.entries(groups).map(([group, names]) => {
    if (!Array.isArray(names) || names.some((name) => name !== null && typeof name !== 'string')) {
      throw new BadRequestError(`"${group}" must be a list of names.`);
    }
    return [group, names.filter((name) => name?.trim())];
  });

  const encoded = JSON.stringify(Object.fromEntries(kept));
  if (Buffer.byteLength(encoded) > MOST_BYTES) {
    throw new BadRequestError('These are too many technologies to store.');
  }
  return encoded;
};

const addSettings = async (req, res) => {
  if (!req.body?.technologies) {
    throw new BadRequestError('Please add technologies data of yours');
  }
  const data = { technologies: encodeTechnologies(req.body.technologies) };
  // The site reads one row. A second tab, or a double click, must not add another.
  if (await settings.count()) {
    throw new ConflictError('The settings exist already. Load the page again to change them.');
  }
  const result = await settings.create(data);

  result.dataValues.technologies = JSON.parse(result.dataValues.technologies);

  res.json({
    succeed: true,
    msg: 'Successfully added settings',
    settings: result,
  });
};

const editSettings = async (req, res) => {
  // Only `technologies` is editable here. The resume columns belong to the
  // upload route, which checks the file and removes the old one.
  const data = { technologies: encodeTechnologies(req.body?.technologies) };

  const row = await settings.findByPk(req.params.id);
  if (!row) throw new NotFoundError('These settings do not exist any more. Load the page again.');
  await row.update(data);

  res.json({
    succeed: true,
    msg: 'Successfully updated settings',
  });
};

const getSettings = async (req, res) => {
  let result = await settings.findAll();
  let settingsRes = undefined;

  if (result[0]) {
    settingsRes = result[0];
    settingsRes.dataValues.technologies = JSON.parse(
      settingsRes.dataValues.technologies
    );
  }

  res.json({
    succeed: true,
    result: settingsRes,
    msg: 'Successfully fetched settings!',
  });
};

/** The single settings row, or null. The table holds at most one. */
const currentSettings = async () => (await settings.findAll({ limit: 1 }))[0] || null;

/**
 * Replaces the stored resume.
 *
 * The file has already been written by multer and verified to be a real PDF by
 * `validateUploads`, which also renamed it to carry a .pdf extension and
 * rewrote `file.path` to the stored URL-style form.
 */
const uploadResumeFile = async (req, res) => {
  const file = req.file;
  if (!file) {
    throw new BadRequestError('No resume file was received.');
  }

  const row = await currentSettings();
  if (!row) {
    // Deleting the just-written file keeps a failed request from leaving an
    // orphan under /uploads that nothing references.
    if (file.absolutePath && existsSync(file.absolutePath)) {
      try {
        unlinkSync(file.absolutePath);
      } catch {
        // Nothing useful to do; the request is failing regardless.
      }
    }
    throw new BadRequestError(
      'Site settings do not exist yet. Create them before uploading a resume.'
    );
  }

  const previous = row.resume;

  await row.update({
    resume: file.path,
    // Trimmed and length-capped: this is the only client-supplied value stored
    // here, and it is echoed back as a Content-Disposition filename.
    resumeOriginalName:
      typeof file.originalname === 'string' && file.originalname.trim()
        ? file.originalname.trim().slice(0, 255)
        : 'resume.pdf',
  });

  // Remove the file this one replaced. Done after the row is updated, so a
  // failure to write the database never deletes the resume that is still live.
  if (previous && previous !== file.path) {
    const previousPath = resolveStoredUploadPath(previous);
    if (previousPath && existsSync(previousPath)) {
      try {
        unlinkSync(previousPath);
      } catch {
        // An orphaned old file is untidy, not harmful. The new one is stored.
      }
    }
  }

  res.json({
    succeed: true,
    msg: 'Successfully updated the resume',
    resume: row.resume,
    resumeOriginalName: row.resumeOriginalName,
  });
};

const deleteResume = async (req, res) => {
  const row = await currentSettings();
  if (!row || !row.resume) {
    throw new NotFoundError('There is no resume to remove.');
  }

  const stored = row.resume;
  await row.update({ resume: null, resumeOriginalName: null });

  const absolutePath = resolveStoredUploadPath(stored);
  if (absolutePath && existsSync(absolutePath)) {
    try {
      unlinkSync(absolutePath);
    } catch {
      // Row is already cleared; a leftover file is not worth failing over.
    }
  }

  res.json({ succeed: true, msg: 'Successfully removed the resume' });
};

const downloadResume = async (req, res, next) => {
  const row = await currentSettings();

  if (!row || !row.resume) {
    throw new NotFoundError('No resume has been uploaded yet.');
  }

  // Resolved through the shared helper rather than joined by hand. The old code
  // did `path.join(__dirname, '../uploads/assets/<hardcoded name>')`, which
  // ignores UPLOADS_DIR entirely -- so with the uploads root on a mounted
  // volume the static mount and this endpoint pointed at different directories
  // and the download failed in exactly the deployment the docs prescribe.
  const filePath = resolveStoredUploadPath(row.resume);

  if (!filePath || !existsSync(filePath)) {
    throw new NotFoundError('The stored resume file is missing.');
  }

  res.download(filePath, row.resumeOriginalName || 'resume.pdf', (err) => {
    if (!err) return;

    // This callback runs asynchronously, outside the request chain whose
    // rejections Express forwards. Throwing here does not produce a 400 —
    // it escapes Express entirely and terminates the process, so a single
    // unauthenticated GET took the whole API down whenever this file was
    // missing. Hand the error to Express instead.
    if (res.headersSent) {
      // The response already started streaming, so no status can be sent.
      // Abort the connection rather than leaving the client hanging.
      res.destroy(err);
      return;
    }

    next(new BadRequestError('Failed to download resume'));
  });
};

module.exports = {
  addSettings,
  editSettings,
  getSettings,
  downloadResume,
  uploadResumeFile,
  deleteResume,
};
