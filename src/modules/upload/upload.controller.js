const prisma = require('../../config/database');
const ApiResponse = require('../../utils/apiResponse');
const ApiError = require('../../utils/apiError');

/**
 * Handle file upload and store details in the database.
 */
const uploadSingleFile = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new ApiError(400, 'No file uploaded or file rejected by filter.');
    }

    // Save media metadata in DB
    const media = await prisma.media.create({
      data: {
        filename: req.file.filename,
        path: req.file.path.replace(/\\/g, '/'), // normalize path slashes
        mimetype: req.file.mimetype,
        size: req.file.size,
        userId: req.user.id, // associate with uploaded user
      },
    });

    res.status(201).json(
      new ApiResponse(201, media, 'File uploaded and registered successfully.')
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadSingleFile,
};
