'use strict';

/**
 * The coding lab. A row with `builtin` is one of the playable parts of the site
 * itself, which only its texts, its picture and its place can change. The four
 * of them go in here with the words they had in the code. A name that is there
 * already keeps its row.
 */

const BUILT_IN = [
  {
    slug: 'jump',
    name: 'Jump',
    line: 'Change the camera and see which of two ways gets the height right.',
    description: 'Jump with your phone or let the figure do it. Then change the camera and see which of two ways gets the height right.',
  },
  {
    slug: 'agents',
    name: 'Ten agents',
    line: 'Choose how often each one is right and see how many runs survive all ten.',
    description: 'Ten AI agents work one after the other. Choose how often each one is right and see how many runs survive all ten.',
  },
  {
    slug: 'computer',
    name: '22 bit adder',
    line: 'Flip the boxes and watch it add your two numbers, block by block.',
    description: 'The adder of the 22-bit computer I built from logic gates. Flip the boxes and watch it add your two numbers, block by block.',
  },
  {
    slug: 'memory',
    name: 'Drawing board',
    line: 'My computer has 704 bits of memory and a face fits in there. Draw yours.',
    description: 'My 22-bit computer has 704 bits of memory and a face fits in there. Draw yours and send it to somebody as a link.',
  },
];

module.exports.up = async ({ sequelize, transaction }) => {
  await sequelize.query(
    `CREATE TABLE IF NOT EXISTS LabThings (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      slug VARCHAR(160) NOT NULL,
      previousSlugs TEXT NULL,
      builtin VARCHAR(24) NULL,
      name VARCHAR(80) NOT NULL,
      line VARCHAR(160) NOT NULL DEFAULT '',
      description VARCHAR(320) NOT NULL DEFAULT '',
      body MEDIUMTEXT NOT NULL,
      picture VARCHAR(512) NULL,
      pictureSize VARCHAR(64) NULL,
      links TEXT NULL,
      hidden TINYINT(1) NOT NULL DEFAULT 1,
      displayOrder INT NOT NULL DEFAULT 0,
      shownAt DATETIME NULL,
      createdAt DATETIME(3) NOT NULL,
      updatedAt DATETIME(3) NOT NULL,
      UNIQUE INDEX lab_things_slug_unique (slug),
      UNIQUE INDEX lab_things_builtin_unique (builtin)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    { transaction }
  );
  for (const [displayOrder, { slug, name, line, description }] of BUILT_IN.entries()) {
    await sequelize.query(
      `INSERT IGNORE INTO LabThings
         (slug, builtin, name, line, description, body, hidden, displayOrder, shownAt, createdAt, updatedAt)
       VALUES (:slug, :slug, :name, :line, :description, '', 0, :displayOrder, UTC_TIMESTAMP(), UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))`,
      { replacements: { slug, name, line, description, displayOrder }, transaction }
    );
  }
};
