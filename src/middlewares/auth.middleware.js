const jwt = require('jsonwebtoken');
const config = require('../config/config');
const prisma = require('../config/database');
const ApiError = require('../utils/apiError');

/**
 * Authentication middleware that verifies JWT and attaches the user to the request object.
 */
const auth = () => async (req, res, next) => {
  try {
    let userId;
    const mode = config.authMode;

    // 1. JWT Authentication mode
    const authHeader = req.headers.authorization;
    if (mode === 'jwt' && authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7); // Remove 'Bearer '
      let payload;
      try {
        payload = jwt.verify(token, config.jwt.secret);
        userId = payload.sub;
      } catch (error) {
        throw new ApiError(401, 'Invalid or expired access token.');
      }
    }
    // 2. Session Authentication mode
    else if (mode === 'session' && req.session && req.session.userId) {
      // If Redis is disabled, enforce in-memory session revocation verification
      if (!config.redis.useRedis) {
        const sessionUtil = require('../utils/session.util');
        const activeSessions = await sessionUtil.getUserSessions(req.session.userId);
        if (!activeSessions.includes(req.sessionID)) {
          throw new ApiError(401, 'This session has been revoked.');
        }
      }
      userId = req.session.userId;
    }
    // 3. No valid authentication is present or matches the mode
    else {
      const authMessage = mode === 'jwt'
        ? 'Authentication required. Please provide a valid Bearer token.'
        : 'Authentication required. Please sign in to establish a session.';
      throw new ApiError(401, authMessage);
    }

    // 4. Fetch the user details
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isEmailVerified: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new ApiError(401, 'User not found or account deactivated.');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Authorization middleware (Role-Based Access Control).
 * @param {...string} roles - Allowed roles.
 */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.'));
  }

  if (roles.length && !roles.includes(req.user.role)) {
    return next(new ApiError(403, 'Forbidden. You do not have permissions to perform this action.'));
  }

  next();
};

module.exports = {
  auth,
  authorize,
};
