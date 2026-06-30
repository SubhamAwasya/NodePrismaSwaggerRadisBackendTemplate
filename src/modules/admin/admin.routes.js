const express = require('express');
const { z } = require('zod');
const adminController = require('./admin.controller');
const { auth, authorize } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate');

// Validation schemas
const getUsersSchema = {
  query: z.object({
    page: z.preprocess((val) => val ? parseInt(val, 10) : undefined, z.number().int().min(1).default(1)),
    limit: z.preprocess((val) => val ? parseInt(val, 10) : undefined, z.number().int().min(1).max(100).default(10)),
  }),
};

const router = express.Router();

// Globally guard all routes in this router with JWT auth and ADMIN role requirement
router.use(auth());
router.use(authorize('ADMIN'));

/**
 * @openapi
 * tags:
 *   name: Admin
 *   description: Administrative dashboard functions
 */

/**
 * @openapi
 * /admin/users:
 *   get:
 *     summary: List all users (Admin only)
 *     description: Retrieve list of all users. Restricted to administrators only.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *         default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *         default: 10
 *         description: Number of results per page
 *     responses:
 *       200:
 *         description: Users list retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (Admin role required)
 */
router.get('/users', validate(getUsersSchema), adminController.getUsers);

/**
 * @openapi
 * /admin/users/{id}/sessions:
 *   delete:
 *     summary: Revoke all active sessions and JWT tokens for a user (Admin only)
 *     description: Instantly logs a user out from all devices by destroying their Redis sessions and revoking all JWT refresh tokens.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: User sessions successfully revoked
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (Admin role required)
 *       404:
 *         description: User not found
 */
router.delete('/users/:id/sessions', adminController.forceLogoutUser);

module.exports = router;
