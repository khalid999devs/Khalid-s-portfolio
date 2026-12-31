const { projects } = require('../models');
const { BadRequestError, NotFoundError, UnauthorizedError } = require('../errors');
const deleteFile = require('../utils/deleteFile');
const {
  EDITABLE_INFO_FIELDS,
  EDITABLE_CONTENT_FIELDS,
  JSON_ARRAY_FIELDS,
  pickProjectFields,
} = require('../utils/projectFields');
const { UPLOAD_FIELDS } = require('../utils/mediaTypes');
const { storedImageSize } = require('../utils/imageSize');
const { storedVideoSize } = require('../utils/videoSize');
const projectValue = require('../utils/projectValue');
const parseProjectId = require('../utils/projectId');
const { isAdmin } = require('../middlewares/adminTokenVerify');

/**
 * The media routes select a column with a `mode` field. Neither route checked
 * it, so an absent or misspelled value skipped every branch and still reported
 * success.
 */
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

/** The columns are TEXT holding JSON, the admin panel expects arrays back. */
const decodeArrayFields = (data) => {
  const decoded = { ...data };
  for (const field of JSON_ARRAY_FIELDS) {
    if (typeof decoded[field] === 'string') {
      decoded[field] = JSON.parse(decoded[field]);
    }
  }
  if ('links' in decoded) decoded.links = JSON.parse(decoded.links) || [];
  return decoded;
};

// Each media list, and where its items keep what multer said about the file.
const UPLOAD_KEYS = {
  videos: 'serverVid',
  sliderContents: 'serverContent',
  thumbnailContents: 'serverThumb',
};
const MEDIA_LIST_FIELDS = Object.keys(UPLOAD_KEYS);

// The stored paths one media column holds: the banner's own, or one per item.
const mediaPaths = (project, field) => {
  if (field === 'bannerImg') return [project.bannerImg];

  try {
    const items = JSON.parse(project[field]);
    return Array.isArray(items) ? items.map((item) => item?.url) : [];
  } catch {
    return [];
  }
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
  projects.sequelize.transaction(async (transaction) => {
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

  let initialInfos = await projects.create({
    ...infos,
    value: projectValue(infos.title),
    // It has no pictures yet. The owner shows it when it is ready.
    hidden: true,
    displayOrder: nextDisplayOrder,
  });

  initialInfos.dataValues.role = JSON.parse(initialInfos.dataValues.role);
  initialInfos.dataValues.techStack = JSON.parse(
    initialInfos.dataValues.techStack
  );
  initialInfos.dataValues.sliderContents = JSON.parse(
    initialInfos.dataValues.sliderContents
  );
  initialInfos.dataValues.thumbnailContents = JSON.parse(
    initialInfos.dataValues.thumbnailContents
  );
  initialInfos.dataValues.videos = JSON.parse(initialInfos.dataValues.videos);

  res.json({
    succeed: true,
    msg: 'Successfully created the project',
    initialInfos,
  });
};

const updateProjectContents = async (req, res) => {
  // Was `let data = req.body`, spread wholesale into `projects.update`. A caller
  // could set any column, including the media paths the delete routes later feed
  // to the filesystem. Media values below come only from what multer actually
  // wrote to disk.
  const data = pickProjectFields(req.body, EDITABLE_CONTENT_FIELDS);

  if (req.files) {
    const uploadedFiles = req.files;

    if (uploadedFiles.bannerImg?.length > 0) {
      data.bannerImg = uploadedFiles.bannerImg[0].path;
    }
    if (uploadedFiles.videos?.length > 0) {
      const readyVideos = uploadedFiles.videos.map((item, index) => ({
        id: `${index + 1}@${Date.now()}`,
        url: item.path,
        serverVid: item,
      }));
      data.videos = JSON.stringify(readyVideos);
    }
    if (uploadedFiles.sliderContents?.length > 0) {
      const readySliderContents = uploadedFiles.sliderContents.map(
        (item, index) => ({
          id: `${index + 1}@${Date.now()}`,
          url: item.path,
          serverContent: item,
        })
      );
      data.sliderContents = JSON.stringify(readySliderContents);
    }
    if (uploadedFiles.thumbnailContents?.length > 0) {
      const readyThumbnailContents = uploadedFiles.thumbnailContents.map(
        (item, index) => ({
          id: `${index + 1}@${Date.now()}`,
          url: item.path,
          serverThumb: item,
        })
      );
      data.thumbnailContents = JSON.stringify(readyThumbnailContents);
    }
  }

  const { project, replaced } = await withProject(req.params.id, async (project, transaction) => {
    // `techStack` is already JSON-encoded by the allowlist.
    await projects.update({ ...data }, { where: { id: project.id }, transaction });
    // An uploaded field replaces what the row held, so those files go with it.
    const fields = UPLOAD_FIELDS.filter((field) => field in data);
    return { project, replaced: fields.flatMap((field) => mediaPaths(project, field)) };
  });
  removeReplaced(replaced);

  const responseData = decodeArrayFields(data);
  for (const field of MEDIA_LIST_FIELDS) {
    if (responseData[field]) responseData[field] = JSON.parse(responseData[field]);
  }

  res.json({
    succeed: true,
    msg: 'Successfully updated project content!',
    result: { ...project, ...responseData },
  });
};

const editProjectInfos = async (req, res) => {
  const projectId = req.params.id;

  let project = await projects.findOne({ where: { id: projectId } });
  if (!project)
    throw new BadRequestError('Please Enter the correct project Id!');

  // The old guard here only rejected bannerImg, videos and sliderContents --
  // it missed thumbnailContents entirely, and let every other column through,
  // including id, value, displayOrder and createdAt. An allowlist cannot have
  // that kind of gap.
  const data = pickProjectFields(req.body, EDITABLE_INFO_FIELDS);

  await projects.update({ ...data }, { where: { id: projectId } });

  res.json({
    succeed: true,
    msg: 'Successfully Updated Project Infos',
    result: { ...project, ...decodeArrayFields(data) },
  });
};

const editProjectContents = async (req, res) => {
  const { mode, contentId } = req.body ?? {};

  // `mode` selects which media column to write. It was never validated, so a
  // request that omitted it -- or misspelled it -- fell through every branch,
  // saved nothing, and still answered 200 "Successfully updated project
  // contents!". Any files multer had already written were left on disk with
  // nothing in the database referencing them.
  assertMediaMode(mode);
  if (!req.files?.[mode]?.length) {
    throw new BadRequestError(`No file was uploaded for "${mode}".`);
  }

  // `JSON.parse(replaceItem)` threw a SyntaxError -- surfacing as a 500 --
  // whenever the field was absent or sent as a bare form value like `false`
  // rather than JSON.
  const replaceItem = parseBooleanish(req.body?.replaceItem);

  const files = req.files[mode];
  const { project, lists, replaced } = await withProject(req.params.id, async (project, transaction) => {
    const replaced = [];

    if (mode === 'bannerImg') {
      replaced.push(project.bannerImg);
      project.bannerImg = files[0].path;
    } else {
      const items = JSON.parse(project[mode]);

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

      project[mode] = JSON.stringify(items);
    }

    // Read before the save: once the row points at the uploads, an error here
    // would have the error handler discard them.
    const lists = Object.fromEntries(
      MEDIA_LIST_FIELDS.map((field) => [field, JSON.parse(project[field])])
    );

    await project.save({ transaction });
    return { project, lists, replaced };
  });
  removeReplaced(replaced);

  Object.assign(project.dataValues, lists);

  res.json({
    succeed: true,
    msg: 'Successfully updated project contents!',
    result: project,
  });
};

/** Puts the items of one media list into the order of `order`, their ids. */
const orderProjectContents = async (req, res) => {
  const { mode, order } = req.body ?? {};
  if (!MEDIA_LIST_FIELDS.includes(mode)) {
    throw new BadRequestError(`"mode" must be one of: ${MEDIA_LIST_FIELDS.join(', ')}.`);
  }

  const next = await withProject(req.params.id, async (project, transaction) => {
    const items = new Map(JSON.parse(project[mode]).map((item) => [item.id, item]));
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

  // Same defect as the edit route: an unrecognised mode matched no branch and
  // still answered "Successfully deleted!" having deleted nothing.
  assertMediaMode(mode);

  const removed = await withProject(req.params.id, async (project, transaction) => {
    const paths = [];

    if (mode === 'bannerImg') {
      paths.push(project.bannerImg);
      project.bannerImg = null;
    } else {
      const items = JSON.parse(project[mode]);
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
    const size = await sizeOf(item?.url);
    if (size) Object.assign(item, size);
  });

// Read from the files for each response, never stored. Lets a page hold each item's space.
const addMediaSizes = async (project) => {
  const data = project.dataValues;
  const images = IMAGE_LIST_FIELDS.flatMap((field) =>
    Array.isArray(data[field]) ? data[field] : []
  );
  const videos = Array.isArray(data.videos) ? data.videos : [];

  const [banner] = await Promise.all([
    storedImageSize(data.bannerImg),
    ...measure(images, storedImageSize),
    ...measure(videos, storedVideoSize),
  ]);
  data.bannerImgSize = banner;
};

// What the server knows about an uploaded file, its name on the owner's computer
// among it, is not for visitors.
const withoutUploads = (project) => {
  for (const [field, key] of Object.entries(UPLOAD_KEYS)) {
    const items = project.dataValues[field];
    if (Array.isArray(items)) for (const item of items) delete item?.[key];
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
    result.forEach((item) => {
      item.dataValues.thumbnailContents = JSON.parse(
        item.dataValues.thumbnailContents
      );
      item.dataValues.role = JSON.parse(item.dataValues.role);
    });
    if (!withHidden) result.forEach(withoutUploads);
    await Promise.all(result.map(addMediaSizes));
  } else if (mode === 'single') {
    if (!projectId) throw new BadRequestError('Project Id must be provided!');
    // MySQL reads '7abc' as 7, and an object as a part of the query.
    const id = parseProjectId(typeof projectId === 'number' ? String(projectId) : projectId);
    result = id && (await projects.findOne({ where: { id, ...visible } }));

    // `findOne` returns null when nothing matches, and the parsing below
    // dereferenced it unguarded -- so asking for a project that does not exist
    // answered 500 with a TypeError rather than 404. Any deleted project, or a
    // stale link, hit this.
    if (!result) {
      throw new NotFoundError('No project found with that id.');
    }

    result.dataValues.techStack = JSON.parse(result.dataValues.techStack);
    result.dataValues.role = JSON.parse(result.dataValues.role);
    result.dataValues.videos = JSON.parse(result.dataValues.videos);
    result.dataValues.thumbnailContents = JSON.parse(
      result.dataValues.thumbnailContents
    );
    result.dataValues.sliderContents = JSON.parse(
      result.dataValues.sliderContents
    );
    if (!withHidden) withoutUploads(result);
    await addMediaSizes(result);
  } else if (mode === 'cat') {
    result = await projects.findAll({
      attributes: ['id', 'title', 'category'],
      where: visible,
    });
    result = [...new Set(result.map((item) => item.dataValues.category))];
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

  // `item.id` and `item.displayOrder` went straight into the query untyped, so
  // a non-numeric id reached the database as-is and a non-integer order could
  // be written to an INTEGER NOT NULL column.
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

  // Previously issued in parallel with no transaction, so a failure partway
  // through left the catalogue in a half-reordered state that nothing repaired.
  await projects.sequelize.transaction(async (transaction) => {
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
  updateProjectContents,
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
