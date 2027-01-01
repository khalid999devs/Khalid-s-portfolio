const { projects } = require('../models');
const { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } = require('../errors');
const deleteFile = require('../utils/deleteFile');
const { EDITABLE_INFO_FIELDS, JSON_ARRAY_FIELDS, MOST_BYTES, pickProjectFields } = require('../utils/projectFields');
const { UPLOAD_FIELDS } = require('../utils/mediaTypes');
const { storedImageSize } = require('../utils/imageSize');
const { storedVideoSize } = require('../utils/videoSize');
const projectValue = require('../utils/projectValue');
const parseProjectId = require('../utils/projectId');
const { readList, readItems } = require('../utils/storedJson');
const transact = require('../utils/transact');
const { isAdmin } = require('../middlewares/adminTokenVerify');

/** The media routes name their column in `mode`. */
const assertMediaMode = (mode) => {
  if (!UPLOAD_FIELDS.includes(mode)) {
    throw new BadRequestError(
      `"mode" must be one of: ${UPLOAD_FIELDS.join(', ')}.`
    );
  }
};

/**
 * Multipart form fields are always strings, so a boolean arrives as "true" or
 * "false" -- and is often absent entirely.
 */
const parseBooleanish = (value) => {
  if (typeof value === 'boolean') return value;
  if (value === undefined || value === null || value === '') return false;
  return value === 'true' || value === '1';
};

// Each media list, and where its items keep what multer said about the file.
const UPLOAD_KEYS = {
  videos: 'serverVid',
  sliderContents: 'serverContent',
  thumbnailContents: 'serverThumb',
};
const MEDIA_LIST_FIELDS = Object.keys(UPLOAD_KEYS);

/** A row with its lists as lists. They are TEXT columns holding JSON. */
const decoded = (project) => {
  const data = project.get();
  for (const field of JSON_ARRAY_FIELDS) if (field in data) data[field] = readList(data[field]);
  for (const field of MEDIA_LIST_FIELDS) if (field in data) data[field] = readItems(data[field]);
  return data;
};

// The stored paths one media column holds: the banner's own, or one per item.
const mediaPaths = (project, field) =>
  field === 'bannerImg' ? [project.bannerImg] : readItems(project[field]).map(({ url }) => url);

/** The items a change starts from. A column nobody can read is left as it is, for somebody to look at. */
const itemsToChange = (project, field) => {
  const text = project[field];
  const items = readItems(text);
  if (items.length === 0 && ![null, '', '[]'].includes(text)) {
    throw new ConflictError(`The ${field} of this project cannot be read in the database, so nothing was changed.`);
  }
  return items;
};

const encodeItems = (items) => {
  const text = JSON.stringify(items);
  if (Buffer.byteLength(text) > MOST_BYTES) {
    throw new BadRequestError('This project cannot hold more files here. Remove some first.');
  }
  return text;
};

// Called once the row is saved, and never throws: an error here would have the
// error handler discard the uploads the row now points at.
const removeReplaced = (paths) => {
  for (const path of paths) {
    try {
      deleteFile(path);
    } catch (error) {
      console.error(
        `[${new Date().toISOString()}] replaced media not removed: ${path} ->`,
        error.message
      );
    }
  }
};

/**
 * One change to a project after the other. Two at once would start from the
 * same media list, and the second would write over what the first added.
 */
const withProject = (id, change) =>
  transact(projects.sequelize, async (transaction) => {
    const project = await projects.findOne({ where: { id }, transaction, lock: true });
    if (!project) throw new BadRequestError('Please Enter the correct project Id!');
    return change(project, transaction);
  });

const createProject = async (req, res) => {
  // The title and the subtitle make a project. It starts hidden, so the rest can wait.
  const { title = null, subtitle = null, overview = '', role = [], date = '', category, locationYear = '' } =
    req.body ?? {};
  const infos = pickProjectFields(
    { title, subtitle, overview, role, date, locationYear, category: category || 'all' },
    EDITABLE_INFO_FIELDS
  );

  // Get the highest displayOrder to set the new project at the end
  const maxOrderProject = await projects.findOne({
    order: [['displayOrder', 'DESC']],
    attributes: ['displayOrder'],
  });
  const nextDisplayOrder = maxOrderProject
    ? maxOrderProject.displayOrder + 1
    : 0;

  const project = await projects.create({
    ...infos,
    value: projectValue(infos.title),
    // It has no pictures yet. The owner shows it when it is ready.
    hidden: true,
    displayOrder: nextDisplayOrder,
  });

  res.json({
    succeed: true,
    msg: 'Successfully created the project',
    initialInfos: decoded(project),
  });
};

const editProjectInfos = async (req, res) => {
  const data = pickProjectFields(req.body, EDITABLE_INFO_FIELDS);
  const project = decoded(await withProject(req.params.id, (row, transaction) => row.update(data, { transaction })));

  res.json({
    succeed: true,
    msg: 'Successfully Updated Project Infos',
    result: Object.fromEntries(Object.keys(data).map((field) => [field, project[field]])),
  });
};

const editProjectContents = async (req, res) => {
  const { mode, contentId } = req.body ?? {};

  assertMediaMode(mode);
  if (!req.files?.[mode]?.length) {
    throw new BadRequestError(`No file was uploaded for "${mode}".`);
  }

  const replaceItem = parseBooleanish(req.body?.replaceItem);

  const files = req.files[mode];
  const { project, replaced } = await withProject(req.params.id, async (project, transaction) => {
    const replaced = [];

    if (mode === 'bannerImg') {
      replaced.push(project.bannerImg);
      project.bannerImg = files[0].path;
    } else {
      const items = itemsToChange(project, mode);

      if (replaceItem) {
        const item = items.find(({ id }) => id === contentId);
        if (!item) throw new BadRequestError('That item does not exist any more.');
        replaced.push(item.url);
        item.url = files[0].path;
        item[UPLOAD_KEYS[mode]] = files[0];
      } else {
        files.forEach((file) => {
          items.push({
            id: `${items.length + 1}@${Date.now()}`,
            url: file.path,
            [UPLOAD_KEYS[mode]]: file,
          });
        });
      }

      project[mode] = encodeItems(items);
    }

    await project.save({ transaction });
    return { project, replaced };
  });
  removeReplaced(replaced);

  res.json({
    succeed: true,
    msg: 'Successfully updated project contents!',
    result: decoded(project),
  });
};

/** Puts the items of one media list into the order of `order`, their ids. */
const orderProjectContents = async (req, res) => {
  const { mode, order } = req.body ?? {};
  if (!MEDIA_LIST_FIELDS.includes(mode)) {
    throw new BadRequestError(`"mode" must be one of: ${MEDIA_LIST_FIELDS.join(', ')}.`);
  }

  const next = await withProject(req.params.id, async (project, transaction) => {
    const items = new Map(itemsToChange(project, mode).map((item) => [item.id, item]));
    if (!Array.isArray(order) || order.length !== items.size || new Set(order).size !== items.size || !order.every((id) => items.has(id))) {
      throw new BadRequestError('The pictures or videos changed meanwhile. Load the page again.');
    }
    const ordered = order.map((id) => items.get(id));
    project[mode] = JSON.stringify(ordered);
    await project.save({ transaction });
    return ordered;
  });
  res.json({ succeed: true, msg: 'Saved the order', result: next });
};

const deleteProjectContents = async (req, res) => {
  const { mode, contentId } = req.body ?? {};

  assertMediaMode(mode);

  const removed = await withProject(req.params.id, async (project, transaction) => {
    const paths = [];

    if (mode === 'bannerImg') {
      paths.push(project.bannerImg);
      project.bannerImg = null;
    } else {
      const items = itemsToChange(project, mode);
      paths.push(...items.filter(({ id }) => id === contentId).map(({ url }) => url));
      project[mode] = JSON.stringify(items.filter(({ id }) => id !== contentId));
    }

    await project.save({ transaction });
    return paths;
  });
  removeReplaced(removed);

  res.json({
    succeed: true,
    msg: 'Successfully deleted!',
  });
};

const deleteProject = async (req, res) => {
  const name = req.body?.name;
  const paths = await withProject(req.params.id, async (project, transaction) => {
    if (typeof name !== 'string' || !name.trim() || name.trim() !== project.title.trim()) {
      throw new BadRequestError('Type the exact title of the project to delete it.');
    }
    await project.destroy({ transaction });
    return ['bannerImg', ...MEDIA_LIST_FIELDS].flatMap((field) => mediaPaths(project, field));
  });
  removeReplaced(paths);

  res.json({
    succeed: true,
    msg: 'Successfully deleted the project!',
  });
};

const IMAGE_LIST_FIELDS = ['thumbnailContents', 'sliderContents'];

const measure = (items, sizeOf) =>
  items.map(async (item) => {
    const size = await sizeOf(item.url);
    if (size) Object.assign(item, size);
  });

// Read from the files for each response, never stored. Lets a page hold each item's space.
const addMediaSizes = async (project) => {
  const images = IMAGE_LIST_FIELDS.flatMap((field) => project[field] ?? []);

  const [banner] = await Promise.all([
    storedImageSize(project.bannerImg),
    ...measure(images, storedImageSize),
    ...measure(project.videos ?? [], storedVideoSize),
  ]);
  project.bannerImgSize = banner;
};

// What the server knows about an uploaded file, its name on the owner's computer
// among it, is not for visitors.
const withoutUploads = (project) => {
  for (const [field, key] of Object.entries(UPLOAD_KEYS)) {
    for (const item of project[field] ?? []) delete item[key];
  }
};

// Every project read goes through here: the POST route and the plain GETs.
const readProjects = async ({ mode, projectId } = {}, withHidden = false) => {
  let result;
  const visible = withHidden ? {} : { hidden: false };

  if (mode === 'all') {
    result = await projects.findAll({
      attributes: [
        'id',
        'title',
        'value',
        'bannerImg',
        'category',
        'subtitle',
        'role',
        'siteLink',
        'codeLink',
        'date',
        'thumbnailContents',
        'displayOrder',
        'createdAt',
        ...(withHidden ? ['hidden'] : []),
      ],
      where: visible,
      // Two can have the same place, and the list must not change by itself.
      order: [['displayOrder', 'ASC'], ['id', 'ASC']],
    });
    result = result.map(decoded);
    if (!withHidden) result.forEach(withoutUploads);
    await Promise.all(result.map(addMediaSizes));
  } else if (mode === 'single') {
    if (!projectId) throw new BadRequestError('Project Id must be provided!');
    // MySQL reads '7abc' as 7, and an object as a part of the query.
    const id = parseProjectId(typeof projectId === 'number' ? String(projectId) : projectId);
    result = id && (await projects.findOne({ where: { id, ...visible } }));

    if (!result) throw new NotFoundError('No project found with that id.');

    result = decoded(result);
    if (!withHidden) withoutUploads(result);
    await addMediaSizes(result);
  } else if (mode === 'cat') {
    result = await projects.findAll({
      attributes: ['id', 'title', 'category'],
      where: visible,
    });
    result = [...new Set(result.map(({ category }) => category))];
  }

  return result;
};

/** Every project a visitor may see, in full. For utils/pages. */
const publicProjects = async () => {
  const listed = await readProjects({ mode: 'all' });
  // One that was hidden in this moment is simply not there.
  const gone = (error) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  };
  const full = listed.map(({ id }) => readProjects({ mode: 'single', projectId: id }).catch(gone));
  return (await Promise.all(full)).filter(Boolean);
};

const sendProjects = (res, result) => {
  res.json({
    succeed: true,
    msg: 'Successfully fetched project data!',
    result: result,
  });
};

const getProjects = async (req, res) => {
  const admin = await isAdmin(req);
  // The panel would otherwise get a list that silently lacks the hidden ones.
  if (req.body?.withHidden && !admin) throw new UnauthorizedError('admin not logged in');
  sendProjects(res, await readProjects(req.body, admin));
};

const getAllProjects = async (req, res) => {
  sendProjects(res, await readProjects({ mode: 'all' }));
};

const getProjectById = async (req, res) => {
  sendProjects(
    res,
    await readProjects({ mode: 'single', projectId: req.params.id })
  );
};

const MOST_ORDER = 2 ** 31 - 1; // an INTEGER column

const reorderProjects = async (req, res) => {
  const { projectOrders } = req.body ?? {};

  if (!projectOrders || !Array.isArray(projectOrders)) {
    throw new BadRequestError('Project orders must be provided as an array');
  }

  const updates = projectOrders.map((item) => {
    const id = Number(item?.id);
    const displayOrder = Number(item?.displayOrder);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new BadRequestError('Each entry needs a positive integer "id".');
    }
    if (!Number.isSafeInteger(displayOrder) || displayOrder < 0 || displayOrder > MOST_ORDER) {
      throw new BadRequestError(
        'Each entry needs a non-negative integer "displayOrder".'
      );
    }
    return { id, displayOrder };
  });

  await transact(projects.sequelize, async (transaction) => {
    // Always in the same order, or two of these could wait for each other.
    for (const { id, displayOrder } of updates.sort((a, b) => a.id - b.id)) {
      await projects.update({ displayOrder }, { where: { id }, transaction });
    }
  });

  res.json({
    succeed: true,
    msg: 'Successfully reordered projects!',
  });
};

module.exports = {
  createProject,
  editProjectInfos,
  editProjectContents,
  orderProjectContents,
  deleteProjectContents,
  deleteProject,
  getProjects,
  getAllProjects,
  getProjectById,
  reorderProjects,
  publicProjects,
};
