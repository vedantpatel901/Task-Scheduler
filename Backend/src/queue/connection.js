const IORedis = require('ioredis');
const { REDIS_URL } = require('../config/server.config.js');

module.exports = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });