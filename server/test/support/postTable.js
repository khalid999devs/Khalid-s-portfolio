'use strict';

const { Op } = require('sequelize');
const oneAfterTheOther = require('./oneAfterTheOther');

// A stand-in for the Posts table: it reads the conditions the controllers
// write, so a query that forgets one returns too much here as well.

const like = (value, pattern) =>
  pattern
    .split('%')
    .reduce(
      (at, part, index, parts) => {
        if (at < 0) return at;
        const found = value.indexOf(part, at);
        if (found < 0 || (index === 0 && found > 0)) return -1;
        const end = found + part.length;
        return index === parts.length - 1 && part && end !== value.length ? -1 : end;
      },
      0
    ) >= 0;

const plain = (value) => (value instanceof Date ? value.getTime() : value);

const OPERATORS = {
  [Op.lte]: (value, limit) => value !== null && plain(value) <= plain(limit),
  [Op.ne]: (value, other) => plain(value) !== plain(other),
  [Op.like]: (value, pattern) => like(String(value ?? ''), pattern),
};

const fits = (row, where = {}) =>
  Reflect.ownKeys(where).every((key) => {
    if (key === Op.or) return where[key].some((one) => fits(row, one));
    const wanted = where[key];
    const operators = wanted && typeof wanted === 'object' ? Object.getOwnPropertySymbols(wanted) : [];
    if (operators.length === 0) return plain(row[key]) === plain(wanted);
    return operators.every((operator) => {
      if (!OPERATORS[operator]) throw new Error(`the stand-in does not know ${String(operator)}`);
      return OPERATORS[operator](row[key], wanted[operator]);
    });
  });

const sorted = (rows, order = []) =>
  [...rows].sort((a, b) => {
    for (const [field, direction] of order) {
      const difference = plain(a[field]) - plain(b[field]);
      if (difference) return direction === 'DESC' ? -difference : difference;
    }
    return 0;
  });

/** Replaces the queries of one model. Returns what the tests need of the table. */
const standIn = (Model) => {
  const rows = new Map();
  let lastId = 0;

  const instance = (row, attributes) =>
    Model.build(
      attributes ? Object.fromEntries(attributes.map((name) => [name, row[name]])) : { ...row },
      { isNewRecord: false, raw: true }
    );
  const matching = ({ where, order } = {}) =>
    sorted([...rows.values()].filter((row) => fits(row, where)), order);

  Model.findAll = async (options = {}) =>
    matching(options).slice(options.offset ?? 0, (options.offset ?? 0) + (options.limit ?? Infinity)).map((row) => instance(row, options.attributes));
  Model.findOne = async (options) => (await Model.findAll({ ...options, limit: 1 }))[0] ?? null;
  Model.findByPk = async (id) => Model.findOne({ where: { id: Number(id) } });
  Model.create = async (values) => {
    if (values.slug && [...rows.values()].some(({ slug }) => slug === values.slug)) {
      throw Object.assign(new Error('Duplicate entry'), { name: 'SequelizeUniqueConstraintError', errors: [] });
    }
    lastId += 1;
    const row = Model.build({ ...values, id: lastId });
    const missing = Object.keys(Model.rawAttributes).map((name) => [name, null]);
    rows.set(lastId, { ...Object.fromEntries(missing), ...row.dataValues });
    return row;
  };
  Model.update = async (values, { where }) => {
    const found = matching({ where });
    found.forEach((row) => Object.assign(row, values));
    return [found.length];
  };
  Model.destroy = async ({ where }) => {
    const found = matching({ where });
    found.forEach((row) => rows.delete(row.id));
    return found.length;
  };

  return {
    clear: async () => rows.clear(),
    row: async (id) => rows.get(id),
    add: async (values) => (await Model.create(values)).id,
  };
};

/** The posts and their versions, which are cleared together. */
module.exports = (db) => {
  oneAfterTheOther(db.sequelize);
  const versions = standIn(db.PostVersion);
  const posts = standIn(db.Post);
  return { ...posts, clear: () => Promise.all([posts.clear(), versions.clear()]) };
};
module.exports.standIn = standIn;
