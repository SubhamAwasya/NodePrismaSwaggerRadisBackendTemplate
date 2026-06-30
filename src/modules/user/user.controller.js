const userService = require('./user.service');
const ApiResponse = require('../../utils/apiResponse');
const ApiError = require('../../utils/apiError');

/**
 * Get profile of the currently logged-in user.
 */
const getProfile = async (req, res, next) => {
  try {
    // req.user is populated by the auth() middleware
    res.status(200).json(
      new ApiResponse(200, req.user, 'User profile retrieved successfully.')
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProfile,
};
