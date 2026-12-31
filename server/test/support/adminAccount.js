'use strict';

const db = require('../../models');
const { openSession } = require('../../utils/adminSession');
const { attachTokenToResponse } = require('../../utils/createToken');

// One account in place of the table, and a session as the login opens it.

const account = { id: 1, userName: 'owner', password: 'the hash of a password' };
db.Admin.findByPk = async (id) => (id === account.id ? { ...account } : null);

const giveSession = (req, res) => {
  attachTokenToResponse('token', { res, token: openSession(account) });
  res.end();
};

module.exports = { account, giveSession };
