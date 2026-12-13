const express = require('express');
const cors = require('cors');
const { param } = require('express-validator');
const validate = require('../../core/validate');
const { protect } = require('../../core/auth');
const { mongoIdParam } = require('../../core/rules');
const rules = require('./portfolio.validators');
const c = require('./portfolio.controller');

// ---------- private: /api/portfolio ----------
const router = express.Router();
router.use(protect);

const id = mongoIdParam('id');

router.get('/', c.getPortfolio);
router.put('/profile', rules.profileRules, validate, c.updateProfile);
router.post('/items', rules.createItemRules, validate, c.createItem);
router
  .route('/items/:id')
  .patch(id, rules.updateItemRules, validate, c.updateItem)
  .delete(id, validate, c.deleteItem);

// ---------- public: /api/public/portfolio/:username ----------
// Any origin may read it (your portfolio site lives on another domain), GET only.
const publicRouter = express.Router();
publicRouter.use(cors({ origin: '*', methods: ['GET'] }));
publicRouter.get(
  '/portfolio/:username',
  param('username').isString().isLength({ min: 3, max: 30 }).withMessage('Invalid username'),
  validate,
  c.getPublicPortfolio
);

module.exports = { router, publicRouter };
