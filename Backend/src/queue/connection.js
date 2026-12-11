const IORedis = require('ioredis');
const { REDIS_URL } = require('../config/server.config.js');

const connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
connection.on('error', (e) => console.error('Redis error:', e.message));

module.exports = connection;
connection.on('connect', () => console.log('Redis connected'));

module.exports = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });