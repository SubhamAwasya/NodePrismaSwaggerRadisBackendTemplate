const userService = require('../user/user.service');
const ApiResponse = require('../../utils/apiResponse');
const sessionUtil = require('../../utils/session.util');
const prisma = require('../../config/database');
const ApiError = require('../../utils/apiError');

const getUsers = async (req, res, next) => {
  try {
    const { page, limit } = req.query;
    const paginatedUsers = await userService.queryUsers({ page, limit });
    res.status(200).json(
      new ApiResponse(200, paginatedUsers, 'Users list retrieved successfully.')
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Force logout a user by revoking all of their sessions and JWT tokens.
 */
const forceLogoutUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = parseInt(id, 10);

    if (isNaN(userId)) {
      throw new ApiError(400, 'Invalid user ID format. Must be an integer.');
    }

    // Check if user exists
    const user = await userService.getUserById(userId);
    if (!user) {
      throw new ApiError(404, 'User not found.');
    }

    // 1. Revoke all active Redis sessions
    await sessionUtil.revokeUserSessions(userId);

    // 2. Revoke all JWT refresh tokens in db
    await prisma.token.deleteMany({
      where: {
        userId: userId,
        type: 'REFRESH',
      },
    });

    // 3. Broadcast real-time forced logout event via Socket.io
    const socketService = require('../../services/socket.service');
    try {
      socketService.getIO().to(`user:${userId}`).emit('force-logout', {
        message: 'Your session has been revoked by an administrator.'
      });
    } catch (err) {
      // Ignore if socket.io is not active or user is not connected
    }

    res.status(200).json(
      new ApiResponse(200, null, `Successfully revoked all sessions and tokens for user: ${user.email}`)
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  forceLogoutUser,
};
