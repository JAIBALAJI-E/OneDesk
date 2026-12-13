/**
 * Home dashboard: one request that summarises every module.
 * Each module owns its own summary logic; this file only combines them.
 */
const express = require('express');
const { protect } = require('../../core/auth');
const asyncHandler = require('../../core/asyncHandler');
const { ok } = require('../../core/helpers');
const { studyOverview } = require('../study/study.controller');
const { moneyOverview } = require('../expenses/expenses.controller');
const Snippet = require('../snippets/snippets.model');
const { Profile, PortfolioItem } = require('../portfolio/portfolio.models');

/** Checklist that nudges the user toward a complete portfolio/resume. */
async function portfolioOverview(userId) {
  const [profile, counts] = await Promise.all([
    Profile.findOne({ user: userId }),
    PortfolioItem.aggregate([{ $match: { user: userId } }, { $group: { _id: '$type', count: { $sum: 1 } } }]),
  ]);
  const count = (type) => counts.find((c) => c._id === type)?.count || 0;

  const checklist = [
    { key: 'headline', label: 'Add a headline', done: Boolean(profile?.headline) },
    { key: 'summary', label: 'Write a short summary', done: Boolean(profile?.summary) },
    { key: 'links', label: 'Add GitHub / LinkedIn links', done: (profile?.links?.length || 0) > 0 },
    { key: 'skills', label: 'List your skills', done: (profile?.skills?.length || 0) > 0 },
    { key: 'projects', label: 'Add at least 2 projects', done: count('project') >= 2 },
    { key: 'education', label: 'Add your education', done: count('education') > 0 },
  ];
  return {
    projects: count('project'),
    experience: count('experience'),
    education: count('education'),
    achievements: count('achievement'),
    isPublic: Boolean(profile?.isPublic),
    completeness: Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100),
    checklist,
  };
}

async function snippetsOverview(userId) {
  const [total, recent] = await Promise.all([
    Snippet.countDocuments({ user: userId }),
    Snippet.find({ user: userId }).sort({ pinned: -1, updatedAt: -1 }).limit(5).select('title kind language tags pinned updatedAt'),
  ]);
  return { total, recent };
}

const getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [study, money, snippets, portfolio] = await Promise.all([
    studyOverview(userId),
    moneyOverview(userId),
    snippetsOverview(userId),
    portfolioOverview(userId),
  ]);
  ok(res, { study, money, snippets, portfolio });
});

const router = express.Router();
router.get('/', protect, getDashboard);

module.exports = router;
