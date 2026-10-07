const { Sequelize } = require('sequelize');
const { DB } = require('./server.config.js');

const sequelize = new Sequelize(DB.name, DB.user, DB.password, {
  host: DB.host,
  port: DB.port,
  dialect: 'postgres',
  logging: false,
});

module.exports = { sequelize };