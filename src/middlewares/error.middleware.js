const config = require('../config/config');
const logger = require('../config/logger');
const ApiError = require('../utils/apiError');

/**
 * Converts generic errors into standard ApiError instances if they are not already.
 */
const errorConverter = (err, req, res, next) => {
  let error = err;
  if (!(error instanceof ApiError)) {
    // Handle Prisma Client errors specifically
    let statusCode = error.statusCode || 500;
    let message = error.message || 'Internal Server Error';

    if (error.code && error.code.startsWith('P')) {
      // Prisma error code mapping
      statusCode = 400;
      if (error.code === 'P2002') {
        message = `Unique constraint failed on field(s): ${error.meta?.target || 'unknown'}`;
      } else if (error.code === 'P2025') {
        statusCode = 404;
        message = 'Record not found';
      } else {
        message = config.env === 'production' ? 'A database error occurred.' : `Database error: ${error.message}`;
      }
    }

    error = new ApiError(statusCode, message, false, err.stack);
  }
  next(error);
};

/**
 * Express error handler middleware.
 */
const errorHandler = (err, req, res, next) => {
  let { statusCode, message } = err;

  // Mask internal server errors in production
  if (config.env === 'production' && !err.isOperational) {
    statusCode = 500;
    message = 'Internal Server Error';
  }

  res.locals.errorMessage = err.message;

  const response = {
    success: false,
    code: statusCode,
    message,
    ...(config.env === 'development' && { stack: err.stack }),
  };

  if (config.env === 'development') {
    logger.error(err);
  } else if (statusCode >= 500) {
    logger.error(`500 Error: ${err.message} - Stack: ${err.stack}`);
  }

  res.status(statusCode).json(response);
};

module.exports = {
  errorConverter,
  errorHandler,
};
