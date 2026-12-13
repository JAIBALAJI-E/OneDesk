const { matchedData } = require('express-validator');
const ApiError = require('./ApiError');

/**
 * Loads a document that belongs to the current user.
 * Returns 404 (not 403) for other users' documents so ids can't be probed.
 */
async function findOwned(Model, id, userId, label = 'Resource') {
  const doc = await Model.findOne({ _id: id, user: userId });
  if (!doc) throw ApiError.notFound(`${label} not found`);
  return doc;
}

/**
 * Body fields that passed validation. Doubles as a write whitelist:
 * anything without a validator rule (e.g. `user`) is dropped.
 */
function validBody(req, { requireSome = false } = {}) {
  const data = matchedData(req, { locations: ['body'] });
  if (requireSome && Object.keys(data).length === 0) {
    throw ApiError.badRequest('No valid fields to update');
  }
  return data;
}

/** Escape user input before using it inside a RegExp (prevents regex injection / ReDoS). */
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Today at 00:00 UTC. Date-only fields are stored as UTC midnight. */
function startOfTodayUTC(offsetDays = 0) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d;
}

/** Standard JSON success envelope. */
const ok = (res, data, status = 200, extra = {}) => res.status(status).json({ success: true, data, ...extra });

module.exports = { findOwned, validBody, escapeRegex, startOfTodayUTC, ok };
