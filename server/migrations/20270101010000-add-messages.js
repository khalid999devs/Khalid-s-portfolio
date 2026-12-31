'use strict';

/**
 * What visitors write on /contact. Stored before it is mailed, so a message
 * survives a mail server that is down. `nextMailAt` is when a waiting one is
 * mailed next. `sendKey` makes a repeated request land on the same row.
 */

module.exports.up = async ({ sequelize, transaction }) => {
  await sequelize.query(
    `CREATE TABLE IF NOT EXISTS Messages (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      sendKey CHAR(36) NOT NULL,
      kind ENUM('role','project','other') NOT NULL,
      name VARCHAR(80) NOT NULL,
      email VARCHAR(254) NOT NULL,
      message TEXT NOT NULL,
      company VARCHAR(120) NULL,
      role VARCHAR(120) NULL,
      terms VARCHAR(16) NULL,
      building VARCHAR(64) NULL,
      box ENUM('inbox','archive','held') NOT NULL DEFAULT 'inbox',
      readAt DATETIME NULL,
      mailState ENUM('waiting','sent','failed','off') NOT NULL DEFAULT 'waiting',
      mailTries INT NOT NULL DEFAULT 0,
      nextMailAt DATETIME NULL,
      mailedAt DATETIME NULL,
      mailError VARCHAR(255) NULL,
      createdAt DATETIME NOT NULL,
      updatedAt DATETIME NOT NULL,
      UNIQUE INDEX messages_send_key_unique (sendKey),
      INDEX messages_box_created_at_idx (box, createdAt),
      INDEX messages_mail_idx (mailState, nextMailAt)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    { transaction }
  );
};

// Never run by scripts/migrate.js. Only for undoing this by hand.
module.exports.down = ({ queryInterface }) => queryInterface.dropTable('Messages');
