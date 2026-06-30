const { PrismaClient } = require('@prisma/client');
const config = require('./config');
const logger = require('./logger');

const prisma = new PrismaClient({
  log: config.env === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
});

// Verify connection
prisma.$connect()
  .then(() => {
    logger.info('Successfully connected to PostgreSQL database via Prisma.');
  })
  .catch((error) => {
    logger.error('PostgreSQL DB connection error:', error);
  });

module.exports = prisma;
