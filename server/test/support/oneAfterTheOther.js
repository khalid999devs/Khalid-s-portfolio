'use strict';

/**
 * A stand-in for `sequelize.transaction`. One runs after the other, which is
 * what the lock on the same rows comes down to.
 */
const oneAfterTheOther = (sequelize) => {
  let turn = Promise.resolve();
  sequelize.transaction = (work) => {
    const mine = turn.then(() => work({}));
    turn = mine.catch(() => {});
    return mine;
  };
};

module.exports = oneAfterTheOther;
