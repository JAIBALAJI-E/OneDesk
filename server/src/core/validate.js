const { validationResult } = require('express-validator');
const ApiError = require('./ApiError');

/**
 * Runs after a chain of express-validator rules. Collects the first
 * error per field and forwards a single 400 ApiError.
 */
function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result
    .array({ onlyFirstError: true })
    .map((err) => ({ field: err.path, message: err.msg }));

  return next(ApiError.badRequest('Validation failed', errors));
}

module.exports = validate;
