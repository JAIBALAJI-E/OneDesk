const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../modules/auth/User.model');
const ApiError = require('./ApiError');
const asyncHandler = require('./asyncHandler');

/**
 * Requires a valid "Authorization: Bearer <token>" header.
 * On success attaches the user document to req.user.
 */
const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized('Authentication token missing');
  }

  // jwt.verify throws JsonWebTokenError / TokenExpiredError,
  // which the central error handler maps to 401.
  const payload = jwt.verify(token, env.jwtSecret);

  const user = await User.findById(payload.sub);
  if (!user) {
    throw ApiError.unauthorized('User for this token no longer exists');
  }

  req.user = user;
  next();
});

module.exports = { protect };
