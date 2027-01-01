'use strict';

const { rateLimit } = require('express-rate-limit');

/**
 * Limits in the memory of this process: they reset on a restart and are not
 * shared between processes. They slow down password guessing and scraping. They
 * are no protection against a flood; that belongs at the proxy or CDN.
 */

const minutes = (n) => n * 60 * 1000;

const shared = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // A 429 must never be cached and served to someone else.
  handler: (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(429).json({ msg: 'Too many requests, please try again later.' });
  },
};

const WINDOW_MS = minutes(15);

const apiLimiter = rateLimit({
  ...shared,
  windowMs: WINDOW_MS,
  limit: 600,
});

/**
 * Login is far stricter than the rest of the API. There is exactly one
 * administrator account, so a legitimate user needs a handful of attempts;
 * anything beyond that is someone guessing.
 */
const adminLoginLimiter = rateLimit({
  ...shared,
  windowMs: WINDOW_MS,
  limit: 10,
  skipSuccessfulRequests: true,
});

/**
 * Password changes and administrator accounts. Kept apart from login, or anyone
 * could use up the login limit and lock the administrator out of changing the
 * password. Only failures count.
 */
const adminAccountLimiter = rateLimit({
  ...shared,
  windowMs: WINDOW_MS,
  limit: 20,
  skipSuccessfulRequests: true,
});

// Browser error reports. A page stuck in an error loop reports a few, not thousands.
const clientErrorLimiter = rateLimit({
  ...shared,
  windowMs: WINDOW_MS,
  limit: 30,
});

// Page views. More than a person opens, less than a script would like to count.
const visitLimiter = rateLimit({
  ...shared,
  windowMs: WINDOW_MS,
  limit: 120,
});

// The contact form. A person sends one or two, a script sends hundreds.
const messageLimiter = rateLimit({
  ...shared,
  windowMs: WINDOW_MS,
  limit: 8,
});

module.exports = {
  apiLimiter,
  adminLoginLimiter,
  adminAccountLimiter,
  clientErrorLimiter,
  visitLimiter,
  messageLimiter,
};
