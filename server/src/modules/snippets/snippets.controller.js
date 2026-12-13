const asyncHandler = require('../../core/asyncHandler');
const { findOwned, validBody, escapeRegex, ok } = require('../../core/helpers');
const Snippet = require('./snippets.model');

/** GET /api/snippets?search=&tag=&kind=&language=&page=&limit= - pinned first, then recently updated. */
const listSnippets = asyncHandler(async (req, res) => {
  const { search, tag, kind, language, page = 1, limit = 20 } = req.query;
  const filter = { user: req.user._id };
  if (tag) filter.tags = tag;
  if (kind) filter.kind = kind;
  if (language) filter.language = language;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { content: pattern }, { tags: pattern }];
  }

  const [items, total] = await Promise.all([
    Snippet.find(filter).sort({ pinned: -1, updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    Snippet.countDocuments(filter),
  ]);
  ok(res, items, 200, { pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
});

/** GET /api/snippets/tags - every tag with how many snippets use it, plus languages used. */
const listTags = asyncHandler(async (req, res) => {
  const match = { $match: { user: req.user._id } };
  const [tags, languages] = await Promise.all([
    Snippet.aggregate([match, { $unwind: '$tags' }, { $group: { _id: '$tags', count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }]),
    Snippet.aggregate([match, { $match: { language: { $ne: '' } } }, { $group: { _id: '$language', count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }]),
  ]);
  ok(res, {
    tags: tags.map((t) => ({ tag: t._id, count: t.count })),
    languages: languages.map((l) => ({ language: l._id, count: l.count })),
  });
});

const getSnippet = asyncHandler(async (req, res) => {
  ok(res, await findOwned(Snippet, req.params.id, req.user._id, 'Snippet'));
});

const createSnippet = asyncHandler(async (req, res) => {
  const snippet = await Snippet.create({ ...validBody(req), user: req.user._id });
  ok(res, snippet, 201);
});

const updateSnippet = asyncHandler(async (req, res) => {
  const snippet = await findOwned(Snippet, req.params.id, req.user._id, 'Snippet');
  snippet.set(validBody(req, { requireSome: true }));
  await snippet.save();
  ok(res, snippet);
});

const deleteSnippet = asyncHandler(async (req, res) => {
  const snippet = await findOwned(Snippet, req.params.id, req.user._id, 'Snippet');
  await snippet.deleteOne();
  ok(res, { id: snippet._id });
});

module.exports = { listSnippets, listTags, getSnippet, createSnippet, updateSnippet, deleteSnippet };
