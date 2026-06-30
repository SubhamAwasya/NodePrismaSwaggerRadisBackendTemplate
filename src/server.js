const http = require('http');
const app = require('./app');
const config = require('./config/config');
const prisma = require('./config/database');
const redis = require('./config/redis');
const logger = require('./config/logger');
const socketService = require('./services/socket.service');

// Initialize workers
require('./workers/email.worker');

let server;

// Create HTTP server wrapper and initialize Socket.io
const httpServer = http.createServer(app);
socketService.init(httpServer, app.sessionMiddleware);

// Start the HTTP server
server = httpServer.listen(config.port, () => {
  logger.info(`🚀 Server running on port http://localhost:${config.port} [Mode: ${config.env}]`);
});

/**
 * Handle server shutdown process.
 */
const exitHandler = () => {
  if (server) {
    server.close(() => {
      logger.info('Express server closed.');
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
};

/**
 * Handle unexpected error rejections.
 */
const unexpectedErrorHandler = (error) => {
  logger.error('Unhandled Rejection or Uncaught Exception:', error);
  exitHandler();
};

process.on('uncaughtException', unexpectedErrorHandler);
process.on('unhandledRejection', unexpectedErrorHandler);

// Graceful Shutdown on termination signals
const gracefulShutdown = (signal) => {
  logger.info(`${signal} received. Initiating graceful shutdown...`);
  if (server) {
    server.close(async () => {
      logger.info('Express server closed.');

      try {
        // Close Prisma client connection
        await prisma.$disconnect();
        logger.info('Database connection closed.');

        // Close Redis client connection if active
        if (redis) {
          await redis.quit();
          logger.info('Redis connection closed.');
        }

        process.exit(0);
      } catch (error) {
        logger.error('Error during graceful shutdown:', error);
        process.exit(1);
      }
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
