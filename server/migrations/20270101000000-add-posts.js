'use strict';

/**
 * The blog. `body` is HTML that utils/postBody.js has cleaned. The lists and
 * the cover's size are TEXT holding JSON, like the project columns, so the
 * table is the same on MySQL and MariaDB.
 *
 * createdAt and updatedAt keep milliseconds: two saves of one post are told
 * apart by updatedAt, and both can fall into the same second.
 */

module.exports.up = async ({ sequelize, transaction }) => {
  await sequelize.query(
    `CREATE TABLE IF NOT EXISTS Posts (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      slug VARCHAR(160) NOT NULL,
      previousSlugs TEXT NOT NULL,
      title VARCHAR(200) NOT NULL DEFAULT '',
      summary VARCHAR(320) NOT NULL DEFAULT '',
      body MEDIUMTEXT NOT NULL,
      cover VARCHAR(512) NULL,
      coverSize VARCHAR(64) NULL,
      coverAlt VARCHAR(320) NOT NULL DEFAULT '',
      tags TEXT NOT NULL,
      status ENUM('draft','published','trash') NOT NULL DEFAULT 'draft',
      publishedAt DATETIME NULL,
      readingMinutes INT NOT NULL DEFAULT 0,
      createdAt DATETIME(3) NOT NULL,
      updatedAt DATETIME(3) NOT NULL,
      UNIQUE INDEX posts_slug_unique (slug),
      INDEX posts_status_published_at_idx (status, publishedAt)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    { transaction }
  );
};
