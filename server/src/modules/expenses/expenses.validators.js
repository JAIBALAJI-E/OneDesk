const { body } = require('express-validator');
const { requiredText, optionalDate, oneOf, mongoIdParam } = require('../../core/rules');
const { CATEGORIES, MAX_MEMBERS } = require('./expenses.models');

const MAX_PAISE = 100000000; // ₹10,00,000 per expense is plenty for personal use

const memberName = (field) =>
  body(field)
    .isString().withMessage('Member names must be text')
    .trim()
    .notEmpty().withMessage('Member names cannot be empty')
    .isLength({ max: 40 }).withMessage('Member names must be at most 40 characters');

const createGroupRules = [
  requiredText('name', 'Group name', 60, true),
  body('members')
    .isArray({ min: 1, max: MAX_MEMBERS - 1 })
    .withMessage(`Add between 1 and ${MAX_MEMBERS - 1} other people`),
  memberName('members.*'),
];

const updateGroupRules = [
  requiredText('name', 'Group name', 60, false),
  body('addMembers').optional().isArray({ max: MAX_MEMBERS }).withMessage('addMembers must be a list'),
  memberName('addMembers.*'),
];

const renameMemberRules = [mongoIdParam('id'), mongoIdParam('memberId'), memberName('name')];

const paise = (field, label) =>
  body(field)
    .isInt({ min: 1, max: MAX_PAISE }).withMessage(`${label} must be a whole number of paise between 1 and ${MAX_PAISE}`)
    .toInt();

/** Split details are checked against the group's members in the controller. */
const expenseRules = (isCreate) => [
  requiredText('description', 'Description', 100, isCreate),
  isCreate ? paise('amount', 'Amount') : paise('amount', 'Amount').optional(),
  (isCreate ? body('paidBy') : body('paidBy').optional()).isMongoId().withMessage('Choose who paid'),
  oneOf('splitType', ['equal', 'exact'], 'Split type'),
  body('participants').optional().isArray({ min: 1 }).withMessage('Choose at least one person to split with'),
  body('participants.*').isMongoId().withMessage('Invalid participant'),
  body('shares').optional().isArray({ min: 1 }).withMessage('Add at least one share'),
  body('shares.*.member').isMongoId().withMessage('Invalid member in shares'),
  body('shares.*.amount').isInt({ min: 0, max: MAX_PAISE }).withMessage('Each share must be whole paise, 0 or more').toInt(),
  oneOf('category', CATEGORIES, 'Category'),
  optionalDate('date', 'Date'),
];

const settleRules = [
  mongoIdParam('id'),
  body('from').isMongoId().withMessage('Choose who paid'),
  body('to').isMongoId().withMessage('Choose who received'),
  paise('amount', 'Amount'),
  optionalDate('date', 'Date'),
];

module.exports = {
  createGroupRules,
  updateGroupRules,
  renameMemberRules,
  createExpenseRules: expenseRules(true),
  updateExpenseRules: expenseRules(false),
  settleRules,
};
