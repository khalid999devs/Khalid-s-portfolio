const { UnauthorizedError } = require('../errors');
const { readSession } = require('../utils/adminSession');

/** Whether the request comes from the admin. For routes that anybody may call. */
const isAdmin = async (req) => Boolean(await readSession(req.signedCookies?.token));

const adminValidate = async (req, res, next) => {
  // An answer for the admin has no place in the cache of a shared computer.
  res.setHeader('Cache-Control', 'no-store');

  const admin = await readSession(req.signedCookies.token);
  if (!admin) throw new UnauthorizedError('admin not logged in');

  req.admin = admin;
  next();
};

module.exports = adminValidate;
module.exports.isAdmin = isAdmin;
