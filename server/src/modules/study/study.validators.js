const { body, query } = require('express-validator');
const { requiredText, optionalText, optionalDate, oneOf, searchQuery } = require('../../core/rules');
const { TASK_TYPES, PRIORITIES } = require('./study.models');

const subjectRules = (isCreate) => [
  requiredText('name', 'Subject name', 60, isCreate),
  optionalText('code', 'Code', 20),
  body('color').optional().matches(/^#[0-9a-fA-F]{6}$/).withMessage('Color must be a hex value like #4f46e5'),
  optionalDate('examDate', 'Exam date'),
];

const taskRules = (isCreate) => [
  requiredText('title', 'Title', 120, isCreate),
  // null or "" = general task with no subject
  body('subject')
    .optional()
    .custom((v) => v === null || v === '' || /^[a-f\d]{24}$/i.test(v))
    .withMessage('Invalid subject'),
  oneOf('type', TASK_TYPES, 'Type'),
  oneOf('priority', PRIORITIES, 'Priority'),
  optionalDate('dueDate', 'Due date'),
  body('done').optional().isBoolean({ strict: true }).withMessage('done must be true or false'),
  optionalText('notes', 'Notes', 1000),
];

const taskQueryRules = [
  query('subject').optional().custom((v) => v === 'none' || /^[a-f\d]{24}$/i.test(v)).withMessage('Invalid subject filter'),
  query('status').optional().isIn(['open', 'done', 'all']).withMessage('Status must be open, done or all'),
  query('due').optional().isIn(['overdue', 'today', 'week', 'later', 'none']).withMessage('Invalid due filter'),
  query('sort').optional().isIn(['due', 'priority', 'newest']).withMessage('Sort must be due, priority or newest'),
  searchQuery,
];

module.exports = {
  createSubjectRules: subjectRules(true),
  updateSubjectRules: subjectRules(false),
  createTaskRules: taskRules(true),
  updateTaskRules: taskRules(false),
  taskQueryRules,
};
