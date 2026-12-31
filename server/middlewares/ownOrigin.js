'use strict';

const { UnauthorizedError } = require('../errors');
const env = require('../config/env');

const READS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Writes come from the site itself. `cors` only leaves its headers out, the
 * route still runs, and SameSite lets every sibling subdomain send the cookie.
 */
const ownOrigin = (req, res, next) => {
  if (READS.has(req.method) || env.allowedOrigins.includes(req.headers.origin)) return next();
  // Reads the projects, whatever the method says.
  if (req.method === 'POST' && /^\/api\/projects\/?$/.test(req.path)) return next();
  throw new UnauthorizedError('This request does not come from the site.');
};

module.exports = ownOrigin;
