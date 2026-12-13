const ApiError = require('../../core/ApiError');
const asyncHandler = require('../../core/asyncHandler');
const { findOwned, validBody, ok } = require('../../core/helpers');
const User = require('../auth/User.model');
const { Profile, PortfolioItem, sortItems, groupItems } = require('./portfolio.models');

/** Every user has exactly one profile; create an empty one the first time it's needed. */
const getOrCreateProfile = (userId) =>
  Profile.findOneAndUpdate({ user: userId }, { $setOnInsert: { user: userId } }, { upsert: true, new: true, runValidators: true });

/** Clears dates sent as "" so Mongoose stores "no date" rather than failing to cast. */
function cleanDates(data) {
  ['startDate', 'endDate'].forEach((k) => {
    if (data[k] === '') data[k] = null;
  });
  return data;
}

/** GET /api/portfolio - owner's full view, including hidden items. */
const getPortfolio = asyncHandler(async (req, res) => {
  const [profile, items] = await Promise.all([
    getOrCreateProfile(req.user._id),
    PortfolioItem.find({ user: req.user._id }),
  ]);
  ok(res, { profile, items: sortItems(items.map((i) => i.toJSON())) });
});

/** PUT /api/portfolio/profile - partial update of the profile fields. */
const updateProfile = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);
  profile.set(validBody(req, { requireSome: true }));
  await profile.save();
  ok(res, profile);
});

const createItem = asyncHandler(async (req, res) => {
  const item = await PortfolioItem.create({ ...cleanDates(validBody(req)), user: req.user._id });
  ok(res, item, 201);
});

const updateItem = asyncHandler(async (req, res) => {
  const item = await findOwned(PortfolioItem, req.params.id, req.user._id, 'Item');
  item.set(cleanDates(validBody(req, { requireSome: true })));
  await item.save();
  ok(res, item);
});

const deleteItem = asyncHandler(async (req, res) => {
  const item = await findOwned(PortfolioItem, req.params.id, req.user._id, 'Item');
  await item.deleteOne();
  ok(res, { id: item._id });
});

/**
 * GET /api/public/portfolio/:username - no auth, open CORS.
 * This is what your own portfolio website fetches. Returns 404 unless the owner
 * switched "public" on, and never includes hidden items or internal ids/fields.
 */
const getPublicPortfolio = asyncHandler(async (req, res) => {
  const user = await User.findOne({ username: String(req.params.username).toLowerCase() });
  const profile = user && (await Profile.findOne({ user: user._id, isPublic: true }));
  if (!profile) throw ApiError.notFound('Portfolio not found');

  const items = await PortfolioItem.find({ user: user._id, visible: true }).lean();
  const publicItem = ({ _id, user: _u, visible, createdAt, updatedAt, __v, ...rest }) => ({ id: _id, ...rest });
  const grouped = groupItems(items);

  res.set('Cache-Control', 'public, max-age=300'); // portfolio data changes rarely
  ok(res, {
    name: user.name,
    username: user.username,
    headline: profile.headline,
    summary: profile.summary,
    location: profile.location,
    contactEmail: profile.contactEmail,
    links: profile.links,
    skills: profile.skills,
    projects: grouped.project.map(publicItem),
    experience: grouped.experience.map(publicItem),
    education: grouped.education.map(publicItem),
    achievements: grouped.achievement.map(publicItem),
    updatedAt: profile.updatedAt,
  });
});

module.exports = { getPortfolio, updateProfile, createItem, updateItem, deleteItem, getPublicPortfolio, getOrCreateProfile };
