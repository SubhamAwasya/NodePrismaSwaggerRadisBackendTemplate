const express = require('express');
const { z } = require('zod');
const productController = require('./product.controller');
const validate = require('../../middlewares/validate');
const { auth, authorize } = require('../../middlewares/auth.middleware');

const router = express.Router();

// Validation schema for creating a product
const createProductSchema = {
  body: z.object({
    sku: z.string().min(3, 'SKU must be at least 3 characters long.'),
    name: z.string().min(1, 'Product name is required.'),
    description: z.string().optional(),
    price: z.coerce.number().positive('Price must be a positive number.'),
  }),
};

/**
 * @openapi
 * tags:
 *   name: Product / Catalog
 *   description: Catalog management endpoints
 */

/**
 * @openapi
 * /products:
 *   get:
 *     summary: Retrieve products (Public)
 *     description: Fetch list of active products.
 *     tags: [Product / Catalog]
 *     responses:
 *       200:
 *         description: Products retrieved successfully
 */
router.get('/', productController.getProducts);

/**
 * @openapi
 * /products:
 *   post:
 *     summary: Create product (Admin only)
 *     description: Register a new product in the catalog.
 *     tags: [Product / Catalog]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - sku
 *               - name
 *               - price
 *             properties:
 *               sku:
 *                 type: string
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               price:
 *                 type: number
 *     responses:
 *       201:
 *         description: Product created successfully
 *       400:
 *         description: Invalid input or SKU already exists
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (Admin role required)
 */
router.post('/', auth(), authorize('ADMIN'), validate(createProductSchema), productController.createProduct);

module.exports = router;
