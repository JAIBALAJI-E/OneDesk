const { body } = require('express-validator');
const validator = require('validator');
const { requiredText, optionalText, optionalUrl, optionalDate, stringArray, oneOf } = require('../../core/rules');
const { ITEM_TYPES } = require('./portfolio.models');

const isHttpUrl = (v) => validator.isURL(v, { protocols: ['http', 'https'], require_protocol: true });

const profileRules = [
  optionalText('headline', 'Headline', 120),
  optionalText('summary', 'Summary', 1500),
  optionalText('location', 'Location', 80),
  body('contactEmail')
    .optional()
    .isString()
    .trim()
    .custom((v) => v === '' || validator.isEmail(v)).withMessage('Contact email is invalid'),
  optionalText('phone', 'Phone', 30),
  body('links').optional().isArray({ max: 8 }).withMessage('At most 8 links'),
  body('links.*.label').isString().trim().notEmpty().withMessage('Each link needs a label').isLength({ max: 30 }),
  body('links.*.url').isString().trim().custom(isHttpUrl).withMessage('Each link needs a full http(s) URL'),
  body('skills').optional().isArray({ max: 10 }).withMessage('At most 10 skill groups'),
  body('skills.*.category').isString().trim().notEmpty().withMessage('Each skill group needs a name').isLength({ max: 40 }),
  ...stringArray('skills.*.items', 'Skills', { maxItems: 30, maxLength: 40 }),
  body('isPublic').optional().isBoolean({ strict: true }).withMessage('isPublic must be true or false'),
];

const itemRules = (isCreate) => [
  isCreate
    ? body('type').isIn(ITEM_TYPES).withMessage(`Type must be one of: ${ITEM_TYPES.join(', ')}`)
    : oneOf('type', ITEM_TYPES, 'Type'),
  requiredText('title', 'Title', 120, isCreate),
  optionalText('subtitle', 'Subtitle', 120),
  optionalText('meta', 'Extra detail', 60),
  optionalText('location', 'Location', 80),
  optionalDate('startDate', 'Start date'),
  optionalDate('endDate', 'End date'),
  body('current').optional().isBoolean({ strict: true }).withMessage('current must be true or false'),
  optionalText('description', 'Description', 1000),
  ...stringArray('bullets', 'Bullet points', { maxItems: 10, maxLength: 300 }),
  ...stringArray('tags', 'Tags', { maxItems: 15, maxLength: 30 }),
  optionalUrl('url', 'Link'),
  optionalUrl('repoUrl', 'Repository link'),
  body('featured').optional().isBoolean({ strict: true }).withMessage('featured must be true or false'),
  body('visible').optional().isBoolean({ strict: true }).withMessage('visible must be true or false'),
];

module.exports = { profileRules, createItemRules: itemRules(true), updateItemRules: itemRules(false) };
