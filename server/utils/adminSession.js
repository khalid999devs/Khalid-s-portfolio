'use strict';

const { createHmac } = require('crypto');
const { sign, verify } = require('jsonwebtoken');
const { Admin } = require('../models');
const env = require('../config/env');

/**
 * A session carries a stamp of the password it was opened with. A new password
 * or a removed account therefore ends every session opened before it, without a
 * table of sessions.
 */
const stampOf = (admin) =>
  createHmac('sha256', env.adminSecret).update(`session:${admin.password}`).digest('base64url');

const openSession = (admin) =>
  sign({ id: admin.id, userName: admin.userName, role: 'admin', stamp: stampOf(admin) }, env.adminSecret, {
    algorithm: 'HS256',
    expiresIn: env.sessionSeconds,
  });

/** What the token says, or null when it is no session of an account that still exists. */
const readSession = async (token) => {
  let session;
  try {
    // The fixed algorithm keeps a token from choosing how it is checked.
    session = verify(token, env.adminSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
  if (session.role !== 'admin') return null;

  const admin = await Admin.findByPk(session.id, { attributes: ['id', 'password'] });
  const { stamp, ...claims } = session;
  return admin && stamp === stampOf(admin) ? claims : null;
};

module.exports = { openSession, readSession };
