const IORedis = require('ioredis');
const {REDIS} = require('../config/server.config.js');

module.exports = new IORedis(REDIS, { maxRetriesPerRequest: null });