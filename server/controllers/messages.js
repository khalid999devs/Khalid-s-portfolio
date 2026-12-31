'use strict';

const { Op } = require('sequelize');
const { Message } = require('../models');
const env = require('../config/env');
const { BadRequestError, NotFoundError, UnauthorizedError } = require('../errors');
const { readMessage, FieldError } = require('../utils/messageFields');
const { mailMessage } = require('../utils/messageMail');

const PAGE_SIZE = 25;
const LAST_PAGE = 1_000_000;
const BOXES = ['inbox', 'archive', 'held'];

const HOUR = 60 * 60 * 1000;
// The limit of the route counts per address, and a flood has many. Above the
// first number nobody is mailed any more, above the second nothing is stored.
const MAILED_PER_HOUR = 20;
const HELD_PER_DAY = 2000;

const tooNew = (error) => error.name === 'SequelizeUniqueConstraintError';

/** Public. The answer is the same for a new message and for one sent twice. */
const createMessage = async (req, res) => {
  // CORS only hides the answer. A page of somebody else must not write at all.
  if (!env.allowedOrigins.includes(req.get('origin'))) {
    throw new UnauthorizedError('Messages are only taken from the site itself.');
  }
  if (!req.is('application/json')) throw new BadRequestError('The message must be JSON.');

  let read;
  try {
    read = readMessage(req.body);
  } catch (error) {
    if (!(error instanceof FieldError)) throw error;
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({ msg: error.message, field: error.field });
    return;
  }

  const since = (ms) => ({ [Op.gt]: new Date(Date.now() - ms) });
  const held =
    read.held ||
    (await Message.count({ where: { box: ['inbox', 'archive'], createdAt: since(HOUR) } })) >= MAILED_PER_HOUR;
  if (held && (await Message.count({ where: { box: 'held', createdAt: since(24 * HOUR) } })) >= HELD_PER_DAY) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(429).json({ msg: 'Too many messages came in today. Please write me an email instead.' });
    return;
  }

  let row = null;
  try {
    row = await Message.create({
      ...read.row,
      ...(held ? { box: 'held', mailState: 'off' } : { nextMailAt: new Date() }),
    });
  } catch (error) {
    if (!tooNew(error)) throw error;
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(201).json({ succeed: true });

  // After the answer: the visitor does not wait for the mail server.
  if (row && !held) mailMessage(row);
};

const escapeLike = (term) => term.replace(/[\\%_]/g, (char) => `\\${char}`);

const listMessages = async (req, res) => {
  const { box = 'inbox', q, page: asked } = req.query ?? {};
  if (!BOXES.includes(box)) throw new BadRequestError(`Box must be one of: ${BOXES.join(', ')}.`);
  const page = Math.min(LAST_PAGE, Math.max(1, Math.trunc(Number(asked)) || 1));

  const where = { box };
  if (typeof q === 'string' && q.trim()) {
    const like = { [Op.like]: `%${escapeLike(q.trim())}%` };
    where[Op.or] = ['name', 'email', 'company', 'role', 'message'].map((field) => ({ [field]: like }));
  }

  const [{ rows, count }, unread, held] = await Promise.all([
    Message.findAndCountAll({
      where,
      attributes: { exclude: ['sendKey'] },
      order: [['createdAt', 'DESC'], ['id', 'DESC']],
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
    Message.count({ where: { box: 'inbox', readAt: null } }),
    Message.count({ where: { box: 'held' } }),
  ]);

  res.json({
    succeed: true,
    result: rows,
    pagination: { page, pages: Math.max(1, Math.ceil(count / PAGE_SIZE)), matched: count },
    totals: { unread, held },
  });
};

const messageOf = async (req) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw new BadRequestError('The id must be a positive integer.');
  const row = await Message.findByPk(id);
  if (!row) throw new NotFoundError('That message does not exist.');
  return row;
};

const updateMessage = async (req, res) => {
  const { read, box } = req.body ?? {};
  const changes = {};
  if (read !== undefined) {
    if (typeof read !== 'boolean') throw new BadRequestError('Read must be true or false.');
    changes.readAt = read ? new Date() : null;
  }
  if (box !== undefined) {
    if (!['inbox', 'archive'].includes(box)) throw new BadRequestError('Box must be inbox or archive.');
    changes.box = box;
  }
  if (Object.keys(changes).length === 0) throw new BadRequestError('Nothing to change.');

  const row = await messageOf(req);
  await row.update(changes);
  res.json({ succeed: true, msg: 'Saved.' });
};

/** Mails it now, also one that had used up its tries or was held back. */
const mailAgain = async (req, res) => {
  const row = await messageOf(req);
  if (row.mailState === 'sent') throw new BadRequestError('That message was already mailed.');
  await row.update({ mailState: 'waiting', mailTries: 0, nextMailAt: new Date() });
  const sent = await mailMessage(row);
  res.json({
    succeed: sent,
    msg: sent ? 'Mailed.' : 'The mail server did not take it. It will be tried again.',
  });
};

const deleteMessage = async (req, res) => {
  const row = await messageOf(req);
  await row.destroy();
  res.json({ succeed: true, msg: 'Deleted.' });
};

module.exports = { createMessage, listMessages, updateMessage, mailAgain, deleteMessage };
