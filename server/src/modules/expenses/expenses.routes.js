const express = require('express');
const validate = require('../../core/validate');
const { protect } = require('../../core/auth');
const { mongoIdParam } = require('../../core/rules');
const rules = require('./expenses.validators');
const c = require('./expenses.controller');

const router = express.Router();
router.use(protect);

const groupId = mongoIdParam('id');
const expenseId = mongoIdParam('expenseId');
const memberId = mongoIdParam('memberId');

router.route('/').get(c.listGroups).post(rules.createGroupRules, validate, c.createGroup);

router
  .route('/:id')
  .get(groupId, validate, c.getGroup)
  .patch(groupId, rules.updateGroupRules, validate, c.updateGroup)
  .delete(groupId, validate, c.deleteGroup);

router
  .route('/:id/members/:memberId')
  .patch(rules.renameMemberRules, validate, c.renameMember)
  .delete(groupId, memberId, validate, c.removeMember);

router.post('/:id/expenses', groupId, rules.createExpenseRules, validate, c.createExpense);
router
  .route('/:id/expenses/:expenseId')
  .patch(groupId, expenseId, rules.updateExpenseRules, validate, c.updateExpense)
  .delete(groupId, expenseId, validate, c.deleteExpense);

router.post('/:id/settlements', rules.settleRules, validate, c.settle);

module.exports = router;
