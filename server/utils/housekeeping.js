'use strict';

const { readdir, rm, stat } = require('fs/promises');
const { join } = require('path');
const { Op } = require('sequelize');
const { DeliveryLog, Message } = require('../models');
const { UPLOADS_ROOT } = require('./uploadPaths');

// Removes what would otherwise grow without end.

const EVERY_MS = 6 * 60 * 60 * 1000;

// An upload gets its real ending once it was checked. One that still has this
// name was cut off by the end of the process. No upload takes an hour.
const UNFINISHED = /^[a-zA-Z]+_[0-9a-f]{32}\.upload$/;
const UNFINISHED_MS = 60 * 60 * 1000;

// Far more than one person sends or reads.
const MOST_ROWS = 10_000;

const removeUnfinishedUploads = async (now = Date.now()) => {
  const entries = await readdir(UPLOADS_ROOT, { withFileTypes: true, recursive: true }).catch(() => []);
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isFile() || !UNFINISHED.test(entry.name)) continue;
    const file = join(entry.parentPath, entry.name);
    const written = await stat(file).catch(() => null);
    if (!written || now - written.mtimeMs < UNFINISHED_MS) continue;
    await rm(file, { force: true });
    removed += 1;
  }
  return removed;
};

const keepNewest = async (Model, where = {}) => {
  const [last] = await Model.findAll({
    attributes: ['id'],
    where,
    order: [['id', 'DESC']],
    offset: MOST_ROWS,
    limit: 1,
  });
  return last ? Model.destroy({ where: { ...where, id: { [Op.lte]: last.id } } }) : 0;
};

const JOBS = {
  'unfinished uploads': removeUnfinishedUploads,
  'delivery logs': () => keepNewest(DeliveryLog),
  'held messages': () => keepNewest(Message, { box: 'held' }),
};

/** Never throws: what is left now goes the next time. */
const cleanUp = async () => {
  for (const [what, work] of Object.entries(JOBS)) {
    try {
      const removed = await work();
      if (removed > 0) console.log(`Removed ${removed} old ${what}.`);
    } catch (error) {
      console.error(`Could not remove old ${what}:`, error.message);
    }
  }
};

let timer = null;

const start = () => {
  if (timer) return;
  timer = setInterval(cleanUp, EVERY_MS);
  timer.unref();
  cleanUp();
};

module.exports = { start, cleanUp, MOST_ROWS };
