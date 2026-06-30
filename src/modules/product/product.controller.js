const prisma = require('../../config/database');
const ApiResponse = require('../../utils/apiResponse');
const ApiError = require('../../utils/apiError');

/**
 * Get all active products (Public query).
 */
const getProducts = async (req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json(
      new ApiResponse(200, products, 'Products list retrieved successfully.')
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new product (Administrative query).
 */
const createProduct = async (req, res, next) => {
  try {
    const { sku, name, description, price } = req.body;

    // Check unique constraint manually for clean error responses
    const existingProduct = await prisma.product.findUnique({
      where: { sku },
    });
    if (existingProduct) {
      throw new ApiError(400, 'Product SKU is already registered.');
    }

    const product = await prisma.product.create({
      data: {
        sku,
        name,
        description,
        price,
      },
    });

    res.status(201).json(
      new ApiResponse(201, product, 'Product created successfully.')
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  createProduct,
};
