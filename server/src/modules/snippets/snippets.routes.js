const express = require('express');
const validate = require('../../core/validate');
const { protect } = require('../../core/auth');
const { mongoIdParam } = require('../../core/rules');
const rules = require('./snippets.validators');
const c = require('./snippets.controller');

const router = express.Router();
router.use(protect);

const id = mongoIdParam('id');

router.get('/tags', c.listTags); // before /:id so "tags" isn't treated as an id
router.route('/').get(rules.listRules, validate, c.listSnippets).post(rules.createRules, validate, c.createSnippet);
router
  .route('/:id')
  .get(id, validate, c.getSnippet)
  .patch(id, rules.updateRules, validate, c.updateSnippet)
  .delete(id, validate, c.deleteSnippet);

module.exports = router;
