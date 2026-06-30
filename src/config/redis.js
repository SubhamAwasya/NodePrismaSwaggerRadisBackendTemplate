const Redis = require('ioredis');
const config = require('./config');
const logger = require('./logger');

let redis = null;

if (config.redis.useRedis) {
  // Create Redis client configuration.
  // Note: maxRetriesPerRequest: null is required by BullMQ.
  redis = new Redis(config.redis.url, {
    maxRetriesPerRequest: null,
  });

  redis.on('connect', () => {
    logger.info('Successfully connected to Redis.');
  });

  redis.on('error', (error) => {
    logger.error('Redis connection error:', error);
  });
} else {
  logger.info('Redis is disabled in environment configuration. No Redis connection established.');
}

module.exports = redis;
