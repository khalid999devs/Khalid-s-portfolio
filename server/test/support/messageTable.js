'use strict';

const { Op } = require('sequelize');

// A stand-in for the Messages table, with the conditions the mail queue relies on.

const time = (value) => (value instanceof Date ? value.getTime() : value);

const fits = (row, where = {}) =>
  Reflect.ownKeys(where).every((key) => {
    if (key === Op.or) return where[key].some((one) => fits(row, one));
    const wanted = where[key];
    if (Array.isArray(wanted)) return wanted.includes(row[key]);
    if (wanted && typeof wanted === 'object' && !(wanted instanceof Date)) {
      if (Op.lte in wanted) return row[key] !== null && time(row[key]) <= time(wanted[Op.lte]);
      if (Op.gt in wanted) return row[key] !== null && time(row[key]) > time(wanted[Op.gt]);
      if (Op.like in wanted) return String(row[key] ?? '').includes(wanted[Op.like].replace(/^%|%$/g, ''));
      throw new Error(`the stand-in does not know the condition on ${String(key)}`);
    }
    return time(row[key] ?? null) === time(wanted);
  });

/** Replaces the queries of `db.Message` and returns its rows. */
module.exports = (db) => {
  const { Message } = db;
  const rows = [];

  const instance = (row) => {
    const made = Message.build({ ...row }, { isNewRecord: false, raw: true });
    made.update = async (values) => {
      Object.assign(row, values);
      Object.assign(made.dataValues, values);
      return made;
    };
    made.destroy = async () => rows.splice(rows.indexOf(row), 1);
    return made;
  };
  const matching = (where) => rows.filter((row) => fits(row, where));

  Message.create = async (values) => {
    if (rows.some(({ sendKey }) => sendKey === values.sendKey)) {
      throw Object.assign(new Error('Duplicate entry'), { name: 'SequelizeUniqueConstraintError', errors: [] });
    }
    const row = { ...Message.build(values).dataValues, id: rows.length + 1, createdAt: new Date() };
    rows.push(row);
    return instance(row);
  };
  Message.update = async (values, { where }) => {
    const found = matching(where);
    found.forEach((row) => {
      Object.entries(values).forEach(([name, value]) => {
        row[name] = value?.val === 'mailTries + 1' ? row.mailTries + 1 : value;
      });
    });
    return [found.length];
  };
  Message.findAll = async ({ where, limit }) => matching(where).slice(0, limit).map(instance);
  Message.findByPk = async (id) => {
    const row = rows.find((one) => one.id === Number(id));
    return row ? instance(row) : null;
  };
  Message.findAndCountAll = async ({ where, limit, offset }) => ({
    rows: matching(where).slice(offset, offset + limit).map(instance),
    count: matching(where).length,
  });
  Message.count = async ({ where }) => matching(where).length;

  return rows;
};
