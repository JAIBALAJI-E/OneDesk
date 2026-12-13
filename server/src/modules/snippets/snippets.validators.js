const { body, query } = require('express-validator');
const { requiredText, optionalText, stringArray, oneOf, searchQuery } = require('../../core/rules');
const { KINDS } = require('./snippets.model');

const snippetRules = (isCreate) => [
  requiredText('title', 'Title', 120, isCreate),
  // Content keeps its whitespace (indentation matters in code), so no trim().
  (isCreate ? body('content') : body('content').optional())
    .isString().withMessage('Content must be text')
    .custom((v) => v.trim().length > 0).withMessage('Content is required')
    .isLength({ max: 20000 }).withMessage('Content must be at most 20,000 characters'),
  oneOf('kind', KINDS, 'Kind'),
  optionalText('language', 'Language', 30),
  ...stringArray('tags', 'Tags', { maxItems: 10, maxLength: 30 }),
  body('pinned').optional().isBoolean({ strict: true }).withMessage('pinned must be true or false'),
];

const listRules = [
  searchQuery,
  query('tag').optional().isString().trim().toLowerCase().isLength({ max: 30 }),
  query('kind').optional().isIn(KINDS).withMessage(`Kind must be one of: ${KINDS.join(', ')}`),
  query('language').optional().isString().trim().toLowerCase().isLength({ max: 30 }),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer').toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50').toInt(),
];

module.exports = { createRules: snippetRules(true), updateRules: snippetRules(false), listRules };
