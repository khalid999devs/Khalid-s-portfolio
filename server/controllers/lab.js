const { LabThing } = require('../models');
const { BadRequestError, ConflictError, NotFoundError } = require('../errors');
const { deleteQuietly } = require('../utils/deleteFile');
const { storedImageSize } = require('../utils/imageSize');
const { OWN_ONLY, readLabFields } = require('../utils/labFields');
const slugify = require('../utils/slugify');
const transact = require('../utils/transact');

// The coding lab: what the owner puts there, and the parts of the site that are
// played on it. Few rows, so every change reads and locks all of them.

// Two can have the same place, and the list must not change by itself.
const ORDER = [['displayOrder', 'ASC'], ['id', 'ASC']];
const ADMIN_ONLY = ['hidden', 'displayOrder', 'shownAt'];

// The parts of the site keep their addresses, also the one without a row, see
// client/src/Constants/lab.js.
const RESERVED = ['jump', 'agents', 'computer', 'memory', 'code', 'new'];
const NAMELESS = 'thing';

const toPublic = (thing) => {
  const data = thing.get();
  for (const field of ADMIN_ONLY) delete data[field];
  return data;
};

const allThings = (options) => LabThing.findAll({ order: ORDER, ...options });

/** What may be open on the site. A part of it keeps its address also when the list leaves it out. */
const publicThings = async () =>
  (await allThings()).filter(({ hidden, builtin }) => !hidden || builtin).map(toPublic);

const getThings = async (req, res) => {
  const things = await allThings({ where: { hidden: false } });
  res.json({ succeed: true, msg: 'Successfully fetched the coding lab!', result: things.map(toPublic) });
};

const getAllForAdmin = async (req, res) => {
  const things = await allThings();
  res.json({ succeed: true, msg: 'Successfully fetched the coding lab!', result: things.map((thing) => thing.get()) });
};

/** One change after the other. `change` gets all rows, and the one with this id. */
const withThings = (id, change) =>
  transact(LabThing.sequelize, async (transaction) => {
    const things = await allThings({ transaction, lock: true });
    const thing = things.find((one) => one.id === Number(id));
    if (id !== null && !thing) throw new NotFoundError('This is not in the lab any more.');
    return change({ things, thing, transaction });
  });

const addressesOf = ({ slug, previousSlugs }) => [slug, ...previousSlugs];

/** `base`, or `base-2` and so on: the first that nothing else has. */
const freeSlug = (base, things, except) => {
  const taken = new Set([...RESERVED, ...things.filter((one) => one !== except).flatMap(addressesOf)]);
  if (!taken.has(base)) return base;
  let number = 2;
  while (taken.has(`${base}-${number}`)) number += 1;
  return `${base}-${number}`;
};

const baseOf = (name) => slugify(name) || NAMELESS;
const follows = ({ slug, name }) => slug === baseOf(name) || slug.replace(/-\d+$/, '') === baseOf(name);

/** The address after a change: the one asked for, or made from the name until somebody could see it. */
const nextSlug = (thing, { slug, name = thing.name }, things) => {
  if (thing.builtin) return thing.slug;
  if (slug) {
    if (slug !== thing.slug && freeSlug(slug, things, thing) !== slug) {
      throw new ConflictError('Something else in the lab has this address.');
    }
    return slug;
  }
  const again = slug === '' || (!thing.shownAt && name !== thing.name && follows(thing));
  return again ? freeSlug(baseOf(name), things, thing) : thing.slug;
};

const createThing = async (req, res) => {
  const fields = await readLabFields(req.body, ['name', 'line']);
  if (!fields.name) throw new BadRequestError('It needs a name.');
  const thing = await withThings(null, ({ things, transaction }) =>
    LabThing.create(
      {
        ...fields,
        slug: freeSlug(baseOf(fields.name), things),
        // The owner shows it when it is ready.
        hidden: true,
        displayOrder: Math.max(-1, ...things.map(({ displayOrder }) => displayOrder)) + 1,
      },
      { transaction }
    )
  );
  res.json({ succeed: true, msg: 'Added. Only you can see it for now.', result: thing.get() });
};

const updateThing = async (req, res) => {
  const fields = await readLabFields(req.body);
  const thing = await withThings(req.params.id, async ({ things, thing, transaction }) => {
    const refused = thing.builtin ? OWN_ONLY.filter((field) => field in fields) : [];
    if (refused.length > 0) {
      throw new BadRequestError(`This is a part of the site, so it has no own ${refused.join(', ')}.`);
    }

    const slug = nextSlug(thing, fields, things);
    const changes = { ...fields, slug };
    if (slug !== thing.slug && thing.shownAt) {
      changes.previousSlugs = [...new Set([...thing.previousSlugs, thing.slug])].filter((one) => one !== slug);
    }
    const { hidden, line } = { hidden: thing.hidden, line: thing.line, ...fields };
    if (!hidden && !line) {
      throw new BadRequestError('Write the one line first. The list on the site shows it below the name.');
    }
    if (!hidden && !thing.shownAt) changes.shownAt = new Date();
    return thing.update(changes, { transaction });
  });
  res.json({ succeed: true, msg: 'Saved', result: thing.get() });
};

const orderThings = async (req, res) => {
  const { order } = req.body ?? {};
  await withThings(null, async ({ things, transaction }) => {
    const ids = new Set(things.map(({ id }) => id));
    if (!Array.isArray(order) || order.length !== ids.size || new Set(order).size !== ids.size || !order.every((id) => ids.has(id))) {
      throw new ConflictError('The lab changed meanwhile. Load the page again.');
    }
    for (const thing of things) {
      const displayOrder = order.indexOf(thing.id);
      if (thing.displayOrder !== displayOrder) await thing.update({ displayOrder }, { transaction });
    }
  });
  res.json({ succeed: true, msg: 'Saved the order' });
};

const findThing = async (id) => {
  const thing = await LabThing.findByPk(id);
  if (!thing) throw new NotFoundError('This is not in the lab any more.');
  return thing;
};

/** Puts a picture, or none, on a thing and removes the file it had. */
const changePicture = async (id, picture, pictureSize) => {
  const { thing, before } = await withThings(id, async ({ thing, transaction }) => {
    const before = thing.picture;
    return { before, thing: await thing.update({ picture, pictureSize }, { transaction }) };
  });
  // Once the row is saved, and never with an error: that would discard the new file.
  deleteQuietly([before]);
  return thing.get();
};

const uploadPicture = async (req, res) => {
  const [file] = req.files ?? [];
  if (!file) throw new BadRequestError('No picture was uploaded.');
  const size = await storedImageSize(file.path);
  if (!size) throw new BadRequestError(`"${file.originalname}" is not a readable picture.`);
  const { width, height } = size;
  res.json({ succeed: true, msg: 'Picture saved', result: await changePicture(req.params.id, file.path, { width, height }) });
};

const removePicture = async (req, res) => {
  res.json({ succeed: true, msg: 'Picture removed', result: await changePicture(req.params.id, null, null) });
};

const deleteThing = async (req, res) => {
  const name = req.body?.name;
  const picture = await withThings(req.params.id, async ({ thing, transaction }) => {
    if (thing.builtin) throw new BadRequestError('This is a part of the site. Hide it instead.');
    if (typeof name !== 'string' || name.trim() !== thing.name) {
      throw new BadRequestError('Type the exact name to delete it.');
    }
    await thing.destroy({ transaction });
    return thing.picture;
  });
  deleteQuietly([picture]);
  res.json({ succeed: true, msg: 'Deleted' });
};

module.exports = {
  getThings,
  getAllForAdmin,
  createThing,
  updateThing,
  orderThings,
  uploadPicture,
  removePicture,
  deleteThing,
  findThing,
  publicThings,
};
