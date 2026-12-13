const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const ITEM_TYPES = ['project', 'experience', 'education', 'achievement'];

// ---------- Profile (one per user) ----------
const linkSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 30 }, // "GitHub", "LinkedIn", ...
    url: { type: String, required: true, trim: true, maxlength: 300 },
  },
  { _id: false }
);

const skillGroupSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, trim: true, maxlength: 40 }, // "Languages"
    items: { type: [String], default: [] }, // ["JavaScript", "Python"]
  },
  { _id: false }
);

const profileSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true, unique: true },
    headline: { type: String, trim: true, maxlength: 120, default: '' }, // "Full-stack developer | MERN"
    summary: { type: String, trim: true, maxlength: 1500, default: '' },
    location: { type: String, trim: true, maxlength: 80, default: '' },
    contactEmail: { type: String, trim: true, lowercase: true, maxlength: 120, default: '' },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    links: { type: [linkSchema], default: [] },
    skills: { type: [skillGroupSchema], default: [] },
    // Off by default: nothing is exposed on the public API until the user opts in.
    isPublic: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// ---------- Portfolio items (projects, experience, education, achievements) ----------
const itemSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ITEM_TYPES, required: true },
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 }, // project name / role / degree
    subtitle: { type: String, trim: true, maxlength: 120, default: '' }, // company / institution / issuer
    meta: { type: String, trim: true, maxlength: 60, default: '' }, // "CGPA 8.7", "1st place", "Team of 4"
    location: { type: String, trim: true, maxlength: 80, default: '' },
    startDate: { type: Date },
    endDate: { type: Date },
    current: { type: Boolean, default: false }, // "Present"
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    bullets: { type: [String], default: [] }, // resume bullet points
    tags: { type: [String], default: [] }, // tech stack / skills used
    url: { type: String, trim: true, maxlength: 300, default: '' }, // live demo / certificate / company site
    repoUrl: { type: String, trim: true, maxlength: 300, default: '' },
    featured: { type: Boolean, default: false },
    visible: { type: Boolean, default: true }, // hide from resume + public API without deleting
  },
  { timestamps: true }
);

itemSchema.pre('validate', function checkDates(next) {
  if (this.current) this.endDate = undefined;
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate('endDate', 'End date cannot be before the start date');
  }
  next();
});

const strip = { transform: (_d, ret) => { delete ret.__v; return ret; } };
profileSchema.set('toJSON', strip);
itemSchema.set('toJSON', strip);

const Profile = mongoose.model('Profile', profileSchema);
const PortfolioItem = mongoose.model('PortfolioItem', itemSchema);

/**
 * Display order inside each section: featured first, then ongoing, then most recent.
 * Done in JS because "current" items have no endDate to sort on.
 */
function sortItems(items) {
  const time = (d) => (d ? new Date(d).getTime() : 0);
  // Number(Boolean(x)) rather than Number(x): Number(undefined) is NaN, which
  // would silently skip these rules for items that lack the flag.
  const flag = (x) => Number(Boolean(x));
  return [...items].sort(
    (a, b) =>
      flag(b.featured) - flag(a.featured) ||
      flag(b.current) - flag(a.current) ||
      time(b.endDate) - time(a.endDate) ||
      time(b.startDate) - time(a.startDate) ||
      time(b.createdAt) - time(a.createdAt)
  );
}

/** { project: [...], experience: [...], education: [...], achievement: [...] } */
function groupItems(items) {
  const groups = Object.fromEntries(ITEM_TYPES.map((t) => [t, []]));
  sortItems(items).forEach((item) => groups[item.type].push(item));
  return groups;
}

module.exports = { Profile, PortfolioItem, ITEM_TYPES, sortItems, groupItems };
