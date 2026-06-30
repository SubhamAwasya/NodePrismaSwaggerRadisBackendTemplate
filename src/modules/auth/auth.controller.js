const authService = require('./auth.service');
const userService = require('../user/user.service');
const emailService = require('../../services/email.service');
const ApiResponse = require('../../utils/apiResponse');
const ApiError = require('../../utils/apiError');
const sessionUtil = require('../../utils/session.util');
const config = require('../../config/config');

/**
 * Register a new user.
 */
const register = async (req, res, next) => {
  try {
    const { email, password, name } = req.body;

    // Create user in database
    const user = await userService.createUser({ email, password, name });

    // Send asynchronous welcome email in the background
    await emailService.sendWelcomeEmail(user.email, user.name);

    const responseData = { user };

    if (config.authMode === 'session') {
      // Save session and track it
      req.session.userId = user.id;
      await sessionUtil.trackSession(user.id, req.sessionID);
    } else {
      // Generate JWT access & refresh tokens
      const tokens = await authService.generateAuthTokens(user);
      responseData.tokens = tokens;
    }

    res.status(201).json(
      new ApiResponse(201, responseData, 'User registered successfully.')
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Log in a user.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Verify credentials
    const user = await authService.loginUserWithEmailAndPassword(email, password);

    // Exclude password from response
    const userResponse = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      createdAt: user.createdAt,
    };

    const responseData = { user: userResponse };

    if (config.authMode === 'session') {
      // Save session and track it
      req.session.userId = user.id;
      await sessionUtil.trackSession(user.id, req.sessionID);
    } else {
      // Generate JWT tokens
      const tokens = await authService.generateAuthTokens(user);
      responseData.tokens = tokens;
    }

    res.status(200).json(
      new ApiResponse(200, responseData, 'User logged in successfully.')
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Refresh access token.
 */
const refreshTokens = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    // Generate a new set of tokens (access + refresh) and revoke old refresh token
    const tokens = await authService.refreshAuth(refreshToken);

    res.status(200).json(
      new ApiResponse(200, tokens, 'Tokens refreshed successfully.')
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Log out a user.
 */
const logout = async (req, res, next) => {
  try {
    // 1. Invalidate express session if it exists
    if (req.session && req.session.userId) {
      const userId = req.session.userId;
      const sessionId = req.sessionID;
      await sessionUtil.untrackSession(userId, sessionId);
      await new Promise((resolve, reject) => {
        req.session.destroy((err) => {
          if (err) return reject(err);
          resolve();
        });
      });
      res.clearCookie('connect.sid');
    }

    // 2. Remove the JWT refresh token from db if provided
    const { refreshToken } = req.body;
    if (refreshToken) {
      await authService.logout(refreshToken);
    }

    res.status(200).json(
      new ApiResponse(200, null, 'User logged out successfully.')
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  refreshTokens,
  logout,
};
