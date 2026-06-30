const express = require('express');
const uploadController = require('./upload.controller');
const { auth } = require('../../middlewares/auth.middleware');
const upload = require('../../middlewares/upload');

const router = express.Router();

/**
 * @openapi
 * tags:
 *   name: Upload
 *   description: File Upload Management
 */

/**
 * @openapi
 * /upload:
 *   post:
 *     summary: Upload a single file
 *     description: Upload a single document, image, or text file. Restricts size to 5MB and saves meta details to database.
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: File binary data to upload.
 *     responses:
 *       201:
 *         description: File uploaded and registered successfully.
 *       400:
 *         description: Unsupported format or file size too large.
 *       401:
 *         description: Unauthorized.
 */
router.post('/', auth(), upload.single('file'), uploadController.uploadSingleFile);

module.exports = router;
