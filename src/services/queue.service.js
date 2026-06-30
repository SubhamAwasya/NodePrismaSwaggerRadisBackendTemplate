const { Queue } = require('bullmq');
const redis = require('../config/redis');
const logger = require('../config/logger');
const config = require('../config/config');

let emailQueue = null;

if (config.redis.useRedis) {
  // Initialize the email queue using the ioredis client
  emailQueue = new Queue('emailQueue', {
    connection: redis,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000, // wait 5s, 10s, 20s...
      },
      removeOnComplete: true, // remove successfully processed jobs to keep Redis clean
      removeOnFail: 100, // keep the last 100 failures for troubleshooting
    },
  });

  logger.info('BullMQ Email Queue initialized.');
} else {
  logger.info('Redis is disabled. BullMQ Email Queue not initialized.');
}

module.exports = {
  emailQueue,
};
