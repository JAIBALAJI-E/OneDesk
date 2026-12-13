const express = require('express');
const validate = require('../../core/validate');
const { protect } = require('../../core/auth');
const { mongoIdParam } = require('../../core/rules');
const rules = require('./study.validators');
const c = require('./study.controller');

const router = express.Router();
router.use(protect);

const id = mongoIdParam('id');

router.get('/overview', c.overview);

router.route('/subjects').get(c.listSubjects).post(rules.createSubjectRules, validate, c.createSubject);
router
  .route('/subjects/:id')
  .patch(id, rules.updateSubjectRules, validate, c.updateSubject)
  .delete(id, validate, c.deleteSubject);

router.route('/tasks').get(rules.taskQueryRules, validate, c.listTasks).post(rules.createTaskRules, validate, c.createTask);
router
  .route('/tasks/:id')
  .patch(id, rules.updateTaskRules, validate, c.updateTask)
  .delete(id, validate, c.deleteTask);

module.exports = router;
