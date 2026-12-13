const mongoose = require('mongoose');

const KINDS = ['code', 'command', 'note'];

/** Lowercase, trim, drop empties and duplicates: ["React", " react ", ""] -> ["react"] */
const normaliseTags = (tags = []) => [...new Set(tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))];

const snippetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    content: { type: String, required: [true, 'Content is required'], maxlength: 20000 },
    kind: { type: String, enum: KINDS, default: 'code' },
    language: { type: String, trim: true, lowercase: true, maxlength: 30, default: '' },
    tags: {
      type: [String],
      set: normaliseTags,
      validate: { validator: (t) => t.length <= 10, message: 'At most 10 tags' },
      default: [],
    },
    pinned: { type: Boolean, default: false },
  },
  { timestamps: true }
);

snippetSchema.index({ user: 1, pinned: -1, updatedAt: -1 });
snippetSchema.index({ user: 1, tags: 1 });

snippetSchema.set('toJSON', { transform: (_d, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Snippet', snippetSchema);
module.exports.KINDS = KINDS;
module.exports.normaliseTags = normaliseTags;
