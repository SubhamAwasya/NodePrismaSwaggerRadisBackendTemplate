const { z } = require('zod');
const ApiError = require('../utils/apiError');

/**
 * Utility to pick specific keys from an object.
 */
const pick = (object, keys) => {
  return keys.reduce((obj, key) => {
    if (object && Object.prototype.hasOwnProperty.call(object, key)) {
      obj[key] = object[key];
    }
    return obj;
  }, {});
};

/**
 * Express middleware to validate incoming request parameters, query strings, and body data against a Zod schema.
 */
const validate = (schema) => (req, res, next) => {
  const validSchema = pick(schema, ['params', 'query', 'body']);
  const object = pick(req, Object.keys(validSchema));

  const zodSchema = z.object(validSchema);
  const result = zodSchema.safeParse(object);

  if (!result.success) {
    const errorMessage = result.error.errors
      .map((errorDetail) => `${errorDetail.path.join('.')}: ${errorDetail.message}`)
      .join(', ');
    return next(new ApiError(400, errorMessage));
  }

  // Assign the validated and parsed details back to req (e.g. string numbers cast to integers)
  Object.assign(req, result.data);
  return next();
};

module.exports = validate;
