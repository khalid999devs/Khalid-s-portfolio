const { compare, hash } = require('bcryptjs');
const { Admin } = require('../models');
const {
  BadRequestError,
  UnauthenticatedError,
  NotFoundError,
} = require('../errors');
const {
  bcryptCost,
  userNameProblem,
  passwordProblem,
} = require('../utils/adminCredentials');
const {
  attachTokenToResponse,
  clearTokenCookie,
} = require('../utils/createToken');
const { openSession } = require('../utils/adminSession');
const transact = require('../utils/transact');

/**
 * Compared against when the username is unknown, so that both failures take the
 * same time. The cost has to be that of a real account, 12.
 */
const ABSENT_ACCOUNT_HASH =
  '$2b$12$fvC1r4RRInqd6GWah3U8nebMq5KTn5KDd.dmFvlDA6VuYwz5JWjZy';

const adminLogin = async (req, res) => {
  const { userName, password } = req.body ?? {};
  if (typeof userName !== 'string' || typeof password !== 'string' || !userName || !password) {
    throw new BadRequestError('Username or Password should not be empty');
  }
  const admin = await Admin.findOne({ where: { userName: userName } });

  // The same answer after the same time, whether the name or the password is wrong.
  const match = await compare(password, admin ? admin.password : ABSENT_ACCOUNT_HASH);
  if (!admin || !match) {
    throw new UnauthenticatedError('Wrong username and password combination');
  }

  attachTokenToResponse('token', { res, token: openSession(admin) });
  res.json({ succeed: true, msg: 'successfully logged in' });
};

const adminLogout = (req, res) => {
  clearTokenCookie(res, 'token');
  res.json({ succeed: true, msg: 'signed out' });
};

const isAdminValidated = (req, res) => {
  res.json({ succeed: true, result: req.admin });
};

/**
 * Lists administrator accounts for the panel, and only what it shows. The hash
 * of a password is never selected.
 */
const listAdmins = async (req, res) => {
  const admins = await Admin.findAll({
    attributes: ['id', 'userName', 'createdAt'],
    order: [['createdAt', 'ASC']],
  });

  res.json({
    succeed: true,
    result: admins,
    // Lets the panel disable "remove" on the last remaining account without a
    // second request.
    total: admins.length,
  });
};

/**
 * Changes the signed-in administrator's own password. Asks for the current one,
 * because a session can be left open on a shared machine.
 */
const changeOwnPassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};

  if (typeof currentPassword !== 'string' || currentPassword === '') {
    throw new BadRequestError('Your current password is required.');
  }

  const problem = passwordProblem(newPassword);
  if (problem) throw new BadRequestError(problem);

  if (newPassword === currentPassword) {
    throw new BadRequestError('The new password must be different from the current one.');
  }

  const admin = await Admin.findByPk(req.admin.id);
  if (!admin) throw new NotFoundError('This account no longer exists.');

  if (!(await compare(currentPassword, admin.password))) {
    throw new UnauthenticatedError('Your current password is not correct.');
  }

  await admin.update({ password: await hash(newPassword, bcryptCost()) });
  // The new password ended every session, this one goes on.
  attachTokenToResponse('token', { res, token: openSession(admin) });

  res.json({ succeed: true, msg: 'Password updated. Every other device is signed out.' });
};

/**
 * Creates another administrator. Needs the creator's own password too, so a
 * stolen cookie alone can't open a second way in.
 */
const createAdmin = async (req, res) => {
  const { userName, password, currentPassword } = req.body || {};

  if (typeof currentPassword !== 'string' || currentPassword === '') {
    throw new BadRequestError('Confirm the action with your own password.');
  }

  const nameProblem = userNameProblem(userName);
  if (nameProblem) throw new BadRequestError(nameProblem);

  const pwProblem = passwordProblem(password);
  if (pwProblem) throw new BadRequestError(pwProblem);

  const creator = await Admin.findByPk(req.admin.id);
  if (!creator) throw new NotFoundError('This account no longer exists.');

  if (!(await compare(currentPassword, creator.password))) {
    throw new UnauthenticatedError('Your password is not correct.');
  }

  const taken = await Admin.findOne({ where: { userName } });
  if (taken) throw new BadRequestError('That username is already taken.');

  const created = await Admin.create({
    userName,
    password: await hash(password, bcryptCost()),
  });

  res.status(201).json({
    succeed: true,
    msg: `Created administrator "${created.userName}".`,
    result: {
      id: created.id,
      userName: created.userName,
      createdAt: created.createdAt,
    },
  });
};

/**
 * Removes another administrator.
 *
 * Nobody can remove their own account, so the last one always stays. Without it
 * the only way back in is a shell on the server.
 */
const removeAdmin = async (req, res) => {
  const { currentPassword } = req.body || {};
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    throw new BadRequestError('A valid administrator id is required.');
  }
  if (typeof currentPassword !== 'string' || currentPassword === '') {
    throw new BadRequestError('Confirm the action with your own password.');
  }
  if (id === req.admin.id) {
    throw new BadRequestError('You cannot remove the account you are signed in as.');
  }

  const actor = await Admin.findByPk(req.admin.id);
  if (!actor) throw new NotFoundError('This account no longer exists.');
  if (!(await compare(currentPassword, actor.password))) {
    throw new UnauthenticatedError('Your password is not correct.');
  }

  // All rows are locked: two administrators who remove each other at the same
  // moment would otherwise leave none.
  const target = await transact(Admin.sequelize, async (transaction) => {
    const admins = await Admin.findAll({ order: [['id', 'ASC']], transaction, lock: true });
    const found = admins.find((one) => one.id === id);
    if (!found) throw new NotFoundError('That administrator does not exist.');
    if (!admins.some((one) => one.id === actor.id)) throw new NotFoundError('This account no longer exists.');
    await found.destroy({ transaction });
    return found;
  });
  res.json({ succeed: true, msg: `Removed administrator "${target.userName}".` });
};

module.exports = {
  adminLogin,
  isAdminValidated,
  adminLogout,
  listAdmins,
  changeOwnPassword,
  createAdmin,
  removeAdmin,
};
