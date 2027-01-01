const { settings } = require('../models');
const { BadRequestError, ConflictError, NotFoundError } = require('../errors');
const { existsSync } = require('fs');
const deleteFile = require('../utils/deleteFile');
const { cut } = require('../utils/plainText');
const transact = require('../utils/transact');
const { resolveStoredUploadPath } = require('../utils/uploadPaths');

const MOST_BYTES = 65_535; // a TEXT column

/** The single settings row, or null. */
const currentSettings = async (options) =>
  (await settings.findAll({ order: [['id', 'ASC']], limit: 1, ...options }))[0] ?? null;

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

/** The groups for an answer. A broken column must not take the whole About page down. */
const readTechnologies = (row) => {
  try {
    return JSON.parse(row.technologies) ?? {};
  } catch {
    return {};
  }
};

const addSettings = async (req, res) => {
  if (!req.body?.technologies) {
    throw new BadRequestError('Please add technologies data of yours');
  }
  const data = { technologies: encodeTechnologies(req.body.technologies) };
  const exist = () => new ConflictError('The settings exist already. Load the page again to change them.');
  if (await settings.count()) throw exist();
  // The site reads one row. With a fixed id, a double click cannot add another.
  const result = await settings.create({ id: 1, ...data }).catch((error) => {
    throw error.name === 'SequelizeUniqueConstraintError' ? exist() : error;
  });

  result.dataValues.technologies = readTechnologies(result);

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
  const result = await currentSettings();
  if (result) result.dataValues.technologies = readTechnologies(result);

  res.json({
    succeed: true,
    result: result ?? undefined,
    msg: 'Successfully fetched settings!',
  });
};

/**
 * Puts other values into the resume columns and removes the file they named
 * before. One after the other, or the file of the slower of two uploads stays.
 */
const replaceResume = async (values, assertRow) => {
  const { row, previous } = await transact(settings.sequelize, async (transaction) => {
    const row = await currentSettings({ transaction, lock: true });
    assertRow(row);
    const previous = row.resume;
    await row.update(values, { transaction });
    return { row, previous };
  });

  try {
    if (previous !== row.resume) deleteFile(previous);
  } catch (error) {
    // The row is right. What is left behind is only untidy.
    console.error(`[${new Date().toISOString()}] old resume not removed ->`, error.message);
  }
  return row;
};

/** The file is a PDF under its final name by now, see middlewares/validateUploads.js. */
const uploadResumeFile = async (req, res) => {
  const { file } = req;
  if (!file) throw new BadRequestError('No resume file was received.');

  const { resume, resumeOriginalName } = await replaceResume(
    { resume: file.path, resumeOriginalName: cut(file.originalname?.trim() ?? '', 255) || 'resume.pdf' },
    (row) => {
      if (!row) throw new BadRequestError('Site settings do not exist yet. Create them before uploading a resume.');
    }
  );

  res.json({ succeed: true, msg: 'Successfully updated the resume', resume, resumeOriginalName });
};

const deleteResume = async (req, res) => {
  await replaceResume({ resume: null, resumeOriginalName: null }, (row) => {
    if (!row?.resume) throw new NotFoundError('There is no resume to remove.');
  });

  res.json({ succeed: true, msg: 'Successfully removed the resume' });
};

const downloadResume = async (req, res, next) => {
  const row = await currentSettings();

  if (!row || !row.resume) {
    throw new NotFoundError('No resume has been uploaded yet.');
  }

  const filePath = resolveStoredUploadPath(row.resume);

  if (!filePath || !existsSync(filePath)) {
    throw new NotFoundError('The stored resume file is missing.');
  }

  res.download(filePath, row.resumeOriginalName || 'resume.pdf', (err) => {
    if (!err) return;

    // Outside the chain whose errors Express catches: a throw here would end the process.
    if (res.headersSent) {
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
