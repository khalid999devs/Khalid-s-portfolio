'use strict';

const db = require('../models');
const { flush } = require('./visitTracker');
const { mailed } = require('./messageMail');
const { closeMail } = require('./sendMail');

// Hosts kill what has not stopped by itself after a few seconds.
const GRACE_MS = 3000;
const MOST_MS = 5000;
// multer removes the files of a request that was cut off, and nothing tells when.
const TIDY_MS = 300;

/**
 * Answers what is under way, cuts off what takes longer, so that half an upload
 * is removed from the disk, notes the mails that left, and stores the visits that
 * were still in memory.
 */
const stop = async (server, { graceMs = GRACE_MS } = {}) => {
  let wasCut = false;
  const cut = setTimeout(() => {
    wasCut = true;
    server.closeAllConnections();
  }, graceMs);
  // The visits at once, should the host be less patient, and the last ones after.
  await Promise.all([flush(), new Promise((resolve) => server.close(resolve))]);
  clearTimeout(cut);
  if (wasCut) await new Promise((resolve) => setTimeout(resolve, TIDY_MS));
  await Promise.all([flush(), mailed()]);
  closeMail();
  await db.sequelize.close();
};

const stopWith = (server) => {
  const end = (signal) => {
    console.log(`${signal}, stopping`);
    setTimeout(() => process.exit(0), MOST_MS).unref();
    stop(server)
      .catch((error) => console.error('Not stopped cleanly:', error.message))
      .finally(() => process.exit(0));
  };
  // Once: a second signal ends the process the hard way.
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, end);
};

module.exports = { stop, stopWith };
