'use strict';

const { BadRequestError, NotFoundError } = require('../errors');
const { live } = require('../utils/pages/live');
const { resolveStoredUploadPath } = require('../utils/uploadPaths');

// The share pictures of what was written since the last build. A small host is
// no place to draw them, so the browser of the admin does it and sends them here.

const answerOf = ({ name, kind, title, line, cover }) => ({ name, kind, title, line, cover: Boolean(cover) });

/** The pictures that are missing, after the pages have been brought up to date. */
const getWanted = async (req, res) => {
  await live().refresh();
  res.json({ succeed: true, msg: 'Successfully fetched the missing pictures!', result: live().wanted().map(answerOf) });
};

const wantedOne = (name) => {
  const one = live().find(name);
  if (!one) throw new NotFoundError('Nobody asked for this picture.');
  return one;
};

/** The cover to draw. From here because the host serves uploads without CORS, and a canvas needs it. */
const getCover = (req, res) => {
  const file = resolveStoredUploadPath(wantedOne(req.params.name).cover);
  if (!file) throw new NotFoundError('It has no cover.');
  res.sendFile(file, { cacheControl: false }, (error) => {
    if (error && !res.headersSent) res.status(404).json({ msg: 'The cover is gone.' });
  });
};

const putPicture = async (req, res) => {
  const { name } = wantedOne(req.params.name);
  if (!(await live().keep(name, req.body))) throw new BadRequestError('This is no share picture of 1200 by 630.');
  res.json({ succeed: true, msg: 'Picture stored' });
};

module.exports = { getWanted, getCover, putPicture };
