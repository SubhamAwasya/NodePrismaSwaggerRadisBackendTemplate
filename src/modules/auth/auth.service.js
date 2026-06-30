const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../../config/config');
const prisma = require('../../config/database');
const userService = require('../user/user.service');
const ApiError = require('../../utils/apiError');

/**
 * Log in a user with email and password.
 */
const loginUserWithEmailAndPassword = async (email, password) => {
  const user = await userService.getUserByEmail(email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new ApiError(401, 'Incorrect email or password.');
  }
  return user;
};

/**
 * Helper to generate a single JWT token.
 */
const generateToken = (userId, expires, type, secret = config.jwt.secret) => {
  const payload = {
    sub: userId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(expires.getTime() / 1000),
    type,
  };
  return jwt.sign(payload, secret);
};

/**
 * Helper to save a generated token to the database.
 */
const saveToken = async (token, userId, expiresAt, type, blacklisted = false) => {
  return prisma.token.create({
    data: {
      token,
      userId,
      expiresAt,
      type,
      blacklisted,
    },
  });
};

/**
 * Helper to parse custom expiration strings (e.g. '15m', '7d').
 */
const parseExpirationString = (expirationString) => {
  const value = parseInt(expirationString, 10);
  const unit = expirationString.slice(-1);
  const date = new Date();
  if (unit === 'm') date.setMinutes(date.getMinutes() + value);
  else if (unit === 'h') date.setHours(date.getHours() + value);
  else if (unit === 'd') date.setDate(date.getDate() + value);
  else date.setMinutes(date.getMinutes() + 15); // Fallback to 15m
  return date;
};

/**
 * Generate access and refresh tokens for a user.
 */
const generateAuthTokens = async (user) => {
  const accessTokenExpires = parseExpirationString(config.jwt.accessExpiration);
  const accessToken = generateToken(user.id, accessTokenExpires, 'ACCESS');

  const refreshTokenExpires = parseExpirationString(config.jwt.refreshExpiration);
  const refreshToken = generateToken(user.id, refreshTokenExpires, 'REFRESH', config.jwt.refreshSecret);

  // Store refresh token in db
  await saveToken(refreshToken, user.id, refreshTokenExpires, 'REFRESH');

  return {
    access: {
      token: accessToken,
      expires: accessTokenExpires,
    },
    refresh: {
      token: refreshToken,
      expires: refreshTokenExpires,
    },
  };
};

/**
 * Refresh authentication by validating refresh token and generating a new set.
 */
const refreshAuth = async (refreshToken) => {
  try {
    const payload = jwt.verify(refreshToken, config.jwt.refreshSecret);
    const tokenDoc = await prisma.token.findFirst({
      where: {
        token: refreshToken,
        type: 'REFRESH',
        userId: payload.sub,
        blacklisted: false,
      },
    });

    if (!tokenDoc) {
      throw new Error();
    }

    const user = await userService.getUserById(payload.sub);
    if (!user) {
      throw new Error();
    }

    // Delete the old refresh token (refresh token rotation)
    await prisma.token.delete({
      where: { id: tokenDoc.id },
    });

    // Generate new tokens
    return await generateAuthTokens(user);
  } catch (error) {
    throw new ApiError(401, 'Please authenticate using a valid refresh token.');
  }
};

/**
 * Revoke/delete refresh token on logout.
 */
const logout = async (refreshToken) => {
  const tokenDoc = await prisma.token.findFirst({
    where: {
      token: refreshToken,
      type: 'REFRESH',
      blacklisted: false,
    },
  });

  if (!tokenDoc) {
    throw new ApiError(404, 'Token not found or already logged out.');
  }

  await prisma.token.delete({
    where: { id: tokenDoc.id },
  });
};

module.exports = {
  loginUserWithEmailAndPassword,
  generateAuthTokens,
  refreshAuth,
  logout,
};
