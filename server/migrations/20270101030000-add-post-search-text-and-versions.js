'use strict';

/**
 * An own title and description of a post for search results, empty means the
 * normal ones, and the table that keeps earlier texts of a post.
 */

const { QueryTypes } = require('sequelize');

const COLUMNS = {
  seoTitle: 'VARCHAR(200)',
  seoDescription: 'VARCHAR(320)',
};

module.exports.up = async ({ sequelize, transaction }) => {
  for (const [name, type] of Object.entries(COLUMNS)) {
    const [found] = await sequelize.query(
      `SELECT COUNT(*) AS count FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'Posts' AND column_name = '${name}'`,
      { type: QueryTypes.SELECT, transaction }
    );
    if (Number(found.count) > 0) continue;
    await sequelize.query(`ALTER TABLE Posts ADD COLUMN ${name} ${type} NOT NULL DEFAULT ''`, { transaction });
  }

  await sequelize.query(
    `CREATE TABLE IF NOT EXISTS PostVersions (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      postId INT NOT NULL,
      title VARCHAR(200) NOT NULL DEFAULT '',
      body MEDIUMTEXT NOT NULL,
      savedAt DATETIME(3) NOT NULL,
      INDEX post_versions_post_id_saved_at_idx (postId, savedAt)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    { transaction }
  );
};
