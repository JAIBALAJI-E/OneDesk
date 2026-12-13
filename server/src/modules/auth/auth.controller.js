const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const User = require('./User.model');
const ApiError = require('../../core/ApiError');
const asyncHandler = require('../../core/asyncHandler');
const { ok } = require('../../core/helpers');

const signToken = (userId) => jwt.sign({ sub: userId.toString() }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

const register = asyncHandler(async (req, res) => {
  const { name, username, email: mail, password } = req.body;

  // Friendly messages up front; unique indexes remain the real guard (race -> 409).
  const existing = await User.findOne({ $or: [{ email: mail }, { username }] }).select('email username');
  if (existing) {
    const field = existing.email === mail ? 'email' : 'username';
    throw new ApiError(409, `This ${field} is already taken`, [{ field, message: `This ${field} is already taken` }]);
  }

  const user = await User.create({ name, username, email: mail, password });
  ok(res, { user, token: signToken(user._id) }, 201);
});

const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  // Same message for unknown email and wrong password: don't reveal which emails exist.
  if (!user || !(await user.comparePassword(req.body.password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  ok(res, { user, token: signToken(user._id) });
});

const me = (req, res) => ok(res, { user: req.user });

module.exports = { register, login, me };
