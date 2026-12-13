const express = require('express');
const rateLimit = require('express-rate-limit');
const env = require('../../config/env');
const validate = require('../../core/validate');
const { protect } = require('../../core/auth');
const { registerRules, loginRules } = require('./auth.validators');
const { register, login, me } = require('./auth.controller');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  message: { success: false, message: 'Too many attempts, please try again in a few minutes' },
});

const router = express.Router();
router.post('/register', authLimiter, registerRules, validate, register);
router.post('/login', authLimiter, loginRules, validate, login);
router.get('/me', protect, me);

module.exports = router;
