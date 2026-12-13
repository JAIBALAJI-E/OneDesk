const env = require('../config/env');
const ApiError = require('./ApiError');

// Internal index fields reported to the client under the field the user typed.
const FIELD_ALIASES = { nameKey: 'name' };

// MongoDB driver / Mongoose errors that mean "can't reach the database right now".
const DB_UNAVAILABLE = new Set([
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongooseServerSelectionError',
]);

/** 404 for any route that did not match. */
function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Translates known library errors into ApiErrors so every failure
 * reaches the client in one consistent shape:
 *   { success: false, message, errors?: [{ field, message }] }
 */
function normaliseError(err) {
  if (err instanceof ApiError) return err;

  // Malformed JSON body (thrown by express.json()).
  if (err.type === 'entity.parse.failed') {
    return ApiError.badRequest('Request body is not valid JSON');
  }
  if (err.type === 'entity.too.large') {
    return new ApiError(413, 'Request body is too large');
  }
  // Other client errors raised by Express/body-parser (e.g. unsupported charset)
  // carry a 4xx status and a message that is safe to show.
  if (err.expose && err.status >= 400 && err.status < 500) {
    return new ApiError(err.status, err.message);
  }

  // Mongoose schema validation.
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return ApiError.badRequest('Validation failed', errors);
  }

  // Bad ObjectId in a URL param, e.g. /api/applications/not-an-id
  if (err.name === 'CastError') {
    return ApiError.badRequest(`Invalid ${err.path}: ${err.value}`);
  }

  // Unique index violation, e.g. duplicate email.
  if (err.code === 11000) {
    // Compound indexes like { user, name } report both keys; name the meaningful one.
    const keys = Object.keys(err.keyValue || err.keyPattern || {}).filter((k) => k !== 'user');
    const field = FIELD_ALIASES[keys[0]] || keys[0] || 'value';
    return new ApiError(409, `This ${field} is already in use`, [{ field, message: `This ${field} is already in use` }]);
  }

  if (err.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Session expired, please log in again');
  }
  // NotBeforeError: a token used before its `nbf` time. Found in a Code0 review.
  if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    return ApiError.unauthorized('Invalid authentication token');
  }

  // Database unreachable (server down, network, timeouts) is temporary, not a bug:
  // 503 tells the client to retry later. Found in a Code0 review.
  if (DB_UNAVAILABLE.has(err.name)) {
    return new ApiError(503, 'Database temporarily unavailable, please try again shortly');
  }

  // Anything else is a programming/infra error.
  return new ApiError(500, 'Something went wrong on our side');
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  const apiError = normaliseError(err);

  if (apiError.statusCode >= 500 && !env.isTest) {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  const body = { success: false, message: apiError.message };
  if (apiError.errors) body.errors = apiError.errors;
  if (!env.isProduction && apiError.statusCode >= 500) body.stack = err.stack;

  res.status(apiError.statusCode).json(body);
}

module.exports = { notFound, errorHandler };
