const { Worker } = require('bullmq');
const redis = require('../config/redis');
const logger = require('../config/logger');
const config = require('../config/config');
const { sendEmailDirect } = require('../services/email.service');

let emailWorker = null;

if (config.redis.useRedis) {
  // Initialize the worker that listens to 'emailQueue' and processes mail sends
  emailWorker = new Worker(
    'emailQueue',
    async (job) => {
      if (job.name === 'sendEmailJob') {
        const { to, subject, text, html } = job.data;
        logger.info(`Worker starting email job ${job.id} for ${to}`);
        
        // Execute the SMTP email sending
        await sendEmailDirect(to, subject, text, html);
      }
    },
    {
      connection: redis,
      concurrency: 5, // process up to 5 jobs concurrently
    }
  );

  emailWorker.on('completed', (job) => {
    logger.info(`Email job ${job.id} successfully completed.`);
  });

  emailWorker.on('failed', (job, error) => {
    logger.error(`Email job ${job ? job.id : 'unknown'} failed: ${error.message}`);
  });
} else {
  logger.info('Redis is disabled. BullMQ email worker not started.');
}

module.exports = emailWorker;
