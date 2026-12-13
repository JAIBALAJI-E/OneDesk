const { body } = require('express-validator');
const User = require('./User.model');

const email = body('email')
  .trim()
  .notEmpty().withMessage('Email is required')
  .isEmail().withMessage('Email is invalid')
  .normalizeEmail({ gmail_remove_dots: false });

const registerRules = [
  body('name').trim().notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
  body('username').trim().toLowerCase()
    .matches(User.USERNAME_RE).withMessage('Username must be 3-30 characters: letters, numbers, - or _'),
  email,
  body('password')
    .isString().withMessage('Password is required')
    .isLength({ min: 8, max: 128 }).withMessage('Password must be 8-128 characters')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
    .matches(/\d/).withMessage('Password must contain a number'),
];

const loginRules = [email, body('password').isString().notEmpty().withMessage('Password is required')];

module.exports = { registerRules, loginRules };
