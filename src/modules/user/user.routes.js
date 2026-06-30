const express = require('express');
const userController = require('./user.controller');
const { auth } = require('../../middlewares/auth.middleware');

const router = express.Router();

/**
 * @openapi
 * tags:
 *   name: Users
 *   description: User Management and Profile Details
 */

/**
 * @openapi
 * /users/me:
 *   get:
 *     summary: Get profile details
 *     description: Retrieve details of the currently authenticated user.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *       401:
 *         description: Unauthorized (Token missing or invalid)
 */
router.get('/me', auth(), userController.getProfile);

module.exports = router;
