'use strict';

const TRIES = 4;

/**
 * A transaction that starts again when the database ended it to free another
 * one that waited for the same rows. `work` must be safe to run twice.
 */
const transact = async (sequelize, work) => {
  for (let tries = 1; ; tries += 1) {
    try {
      return await sequelize.transaction(work);
    } catch (error) {
      if (error.original?.code !== 'ER_LOCK_DEADLOCK' || tries === TRIES) throw error;
    }
  }
};

module.exports = transact;
