/** Reusable express-validator building blocks shared by all modules. */
const { body, param, query } = require('express-validator');
const validator = require('validator');

/** Required on create, optional on update; trimmed, non-empty, max length. */
const requiredText = (field, label, max, isCreate) =>
  (isCreate ? body(field) : body(field).optional())
    .isString().withMessage(`${label} must be text`)
    .trim()
    .notEmpty().withMessage(`${label} is required`)
    .isLength({ max }).withMessage(`${label} must be at most ${max} characters`);

/** Optional text that may be cleared with "" (null counts as "not provided"). */
const optionalText = (field, label, max) =>
  body(field)
    .optional({ values: 'null' })
    .isString().withMessage(`${label} must be text`)
    .trim()
    .isLength({ max }).withMessage(`${label} must be at most ${max} characters`);

/**
 * Optional http(s) URL. "" is allowed so the value can be cleared; it must reach
 * matchedData(), which is why this can't use optional({ values: 'falsy' }).
 */
const optionalUrl = (field, label = field) =>
  body(field)
    .optional()
    .isString().withMessage(`${label} must be text`)
    .trim()
    .custom((v) => v === '' || validator.isURL(v, { protocols: ['http', 'https'], require_protocol: true }))
    .withMessage(`${label} must be a full http(s) link`);

/** Optional date; "" or null clears it. */
const optionalDate = (field, label = field) =>
  body(field)
    .optional()
    .custom((v) => v === '' || v === null || !Number.isNaN(Date.parse(v)))
    .withMessage(`${label} must be a valid date`);

/** Optional array of short strings (tags, tech stack, bullet points). */
const stringArray = (field, label, { maxItems, maxLength }) => [
  body(field)
    .optional()
    .isArray({ max: maxItems }).withMessage(`${label} must be a list of at most ${maxItems} items`),
  body(`${field}.*`)
    .isString().withMessage(`Each ${label.toLowerCase()} entry must be text`)
    .trim()
    .notEmpty().withMessage(`${label} entries cannot be empty`)
    .isLength({ max: maxLength }).withMessage(`Each ${label.toLowerCase()} entry must be at most ${maxLength} characters`),
];

const oneOf = (field, values, label = field) =>
  body(field).optional().isIn(values).withMessage(`${label} must be one of: ${values.join(', ')}`);

const mongoIdParam = (name = 'id') => param(name).isMongoId().withMessage(`Invalid ${name}`);

const searchQuery = query('search')
  .optional()
  .isString()
  .trim()
  .isLength({ max: 100 }).withMessage('Search must be at most 100 characters');

module.exports = { requiredText, optionalText, optionalUrl, optionalDate, stringArray, oneOf, mongoIdParam, searchQuery };
