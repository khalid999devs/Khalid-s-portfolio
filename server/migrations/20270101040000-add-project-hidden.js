'use strict';

/** A project that only the panel shows. Every existing one stays visible. */

const { QueryTypes } = require('sequelize');

module.exports.up = async ({ sequelize, transaction }) => {
  const [found] = await sequelize.query(
    `SELECT COUNT(*) AS count FROM information_schema.columns
      WHERE table_schema = DATABASE() AND table_name = 'projects' AND column_name = 'hidden'`,
    { type: QueryTypes.SELECT, transaction }
  );
  if (Number(found.count) > 0) return;
  await sequelize.query('ALTER TABLE projects ADD COLUMN hidden TINYINT(1) NOT NULL DEFAULT 0', { transaction });
};
