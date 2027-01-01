'use strict';

const { readdirSync } = require('fs');
const { join } = require('path');
const Sequelize = require('sequelize');
const config = require('../config/config');

const sequelize = new Sequelize(config);
const db = { sequelize, Sequelize };

for (const file of readdirSync(__dirname).filter((name) => name.endsWith('.js') && name !== 'index.js')) {
  const model = require(join(__dirname, file))(sequelize, Sequelize.DataTypes);
  // The table was made for a model called "admin".
  db[model.name === 'admin' ? 'Admin' : model.name] = model;
}

module.exports = db;
