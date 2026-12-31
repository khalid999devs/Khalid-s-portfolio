'use strict';

/**
 * More links of a project: a JSON list of { url, label? } as text, like the
 * other lists of the table. NULL means none, so existing rows need nothing.
 */

const { QueryTypes } = require('sequelize');

module.exports.up = async ({ sequelize, transaction }) => {
  const [found] = await sequelize.query(
    `SELECT COUNT(*) AS count FROM information_schema.columns
      WHERE table_schema = DATABASE() AND table_name = 'projects' AND column_name = 'links'`,
    { type: QueryTypes.SELECT, transaction }
  );
  if (Number(found.count) > 0) return;
  await sequelize.query('ALTER TABLE projects ADD COLUMN links TEXT NULL', { transaction });
};
