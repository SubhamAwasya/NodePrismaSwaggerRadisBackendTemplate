const bcrypt = require('bcryptjs');
const prisma = require('../../config/database');
const ApiError = require('../../utils/apiError');

/**
 * Create a new user with hashed password.
 */
const createUser = async (userBody) => {
  const existingUser = await prisma.user.findUnique({
    where: { email: userBody.email.toLowerCase() },
  });

  if (existingUser) {
    throw new ApiError(400, 'Email is already registered.');
  }

  const hashedPassword = await bcrypt.hash(userBody.password, 10);

  return prisma.user.create({
    data: {
      email: userBody.email.toLowerCase(),
      password: hashedPassword,
      name: userBody.name,
      role: userBody.role || 'USER',
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isEmailVerified: true,
      createdAt: true,
    },
  });
};

/**
 * Fetch a user by their email address.
 */
const getUserByEmail = async (email) => {
  return prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });
};

/**
 * Fetch a user by their ID.
 */
const getUserById = async (id) => {
  return prisma.user.findUnique({
    where: { id },
  });
};

/**
 * Query all users with pagination (Admin dashboard function).
 * @param {object} [options] - Pagination options
 * @param {number} [options.page] - Current page number
 * @param {number} [options.limit] - Max records per page
 */
const queryUsers = async (options = {}) => {
  const page = options.page || 1;
  const limit = options.limit || 10;
  const skip = (page - 1) * limit;

  const [users, totalResults] = await Promise.all([
    prisma.user.findMany({
      skip,
      take: limit,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isEmailVerified: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    }),
    prisma.user.count(),
  ]);

  const totalPages = Math.ceil(totalResults / limit);

  return {
    results: users,
    page,
    limit,
    totalPages,
    totalResults,
  };
};

module.exports = {
  createUser,
  getUserByEmail,
  getUserById,
  queryUsers,
};
