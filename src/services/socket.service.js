const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config/config');
const logger = require('../config/logger');

let io = null;

/**
 * Initialize Socket.io with the HTTP server.
 * @param {object} server - HTTP Server instance
 * @param {function} [sessionMiddleware] - Shared Express Session middleware for cookie auth
 */
const init = (server, sessionMiddleware) => {
  io = new Server(server, {
    cors: {
      origin: '*', // Customize this in production for security
      methods: ['GET', 'POST'],
    },
  });

  logger.info('🔌 Socket.io initialized successfully.');

  // Connection Handshake Security Middleware
  io.use(async (socket, next) => {
    try {
      const mode = config.authMode;

      // 1. JWT Mode Handshake Authentication
      if (mode === 'jwt') {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        if (!token) {
          return next(new Error('Authentication failed: Missing Bearer Token in handshake payload.'));
        }

        const payload = jwt.verify(token, config.jwt.secret);
        socket.userId = payload.sub;
        logger.info(`🔌 Socket authenticated: client ${socket.id} parsed User ID ${socket.userId} (JWT)`);
        return next();
      }

      // 2. Session Mode Handshake Authentication
      if (mode === 'session') {
        if (!sessionMiddleware) {
          return next(new Error('Authentication failed: Session middleware not configured.'));
        }

        // Run express-session middleware on socket request object
        sessionMiddleware(socket.request, {}, () => {
          const sessionObj = socket.request.session;
          if (sessionObj && sessionObj.userId) {
            socket.userId = sessionObj.userId;
            logger.info(`🔌 Socket authenticated: client ${socket.id} parsed User ID ${socket.userId} (Session)`);
            return next();
          }
          return next(new Error('Authentication failed: Invalid or expired session cookie.'));
        });
      }
    } catch (error) {
      logger.warn(`🔌 Socket auth failed: client ${socket.id} connection rejected: ${error.message}`);
      return next(new Error('Authentication failed: ' + error.message));
    }
  });

  io.on('connection', (socket) => {
    logger.info(`🔌 Client connected: ${socket.id} (User ID: ${socket.userId})`);

    // Standard client handshake / join room event (example)
    socket.on('join', (room) => {
      // Security enforcement: Users can only join their private room "user:{userId}"
      if (room.startsWith('user:') && room !== `user:${socket.userId}`) {
        logger.warn(`🔌 Client ${socket.id} blocked from unauthorized room access: ${room}`);
        socket.emit('message', { success: false, message: 'Access Denied: You can only subscribe to your own user room.' });
        return;
      }

      socket.join(room);
      logger.info(`🔌 Client ${socket.id} joined room: ${room}`);
      socket.emit('joined', { room });
    });

    socket.on('disconnect', () => {
      logger.info(`🔌 Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

/**
 * Get the initialized Socket.io server instance.
 * @returns {object} Socket.io server instance
 */
const getIO = () => {
  if (!io) {
    throw new Error('Socket.io has not been initialized. Call init(server) first.');
  }
  return io;
};

module.exports = {
  init,
  getIO,
};
