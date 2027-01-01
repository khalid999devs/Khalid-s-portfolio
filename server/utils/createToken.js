const env = require('../config/env');

const attachTokenToResponse = (tokenName, { res, token }) => {
  res.cookie(tokenName || 'token', token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    // As long as the token itself.
    maxAge: env.sessionSeconds * 1000,
    signed: true,
  });
};

const clearTokenCookie = (res, tokenName) => {
  // Clearing only works when the attributes match those the cookie was set with.
  res.clearCookie(tokenName || 'token', {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    signed: true,
  });
};

module.exports = {
  attachTokenToResponse,
  clearTokenCookie,
};
