const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const CATEGORIES = ['food', 'travel', 'stay', 'shopping', 'entertainment', 'utilities', 'other'];
const MAX_MEMBERS = 20;

// ---------- Group ----------
// Members are just names: friends don't need an account to be part of a split.
// Exactly one member is flagged `isMe` - the logged-in owner.
const memberSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 40 },
  isMe: { type: Boolean, default: false },
});

const groupSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: [true, 'Group name is required'], trim: true, maxlength: 60 },
    members: {
      type: [memberSchema],
      validate: [
        { validator: (m) => m.length >= 2, message: 'A group needs at least 2 people' },
        { validator: (m) => m.length <= MAX_MEMBERS, message: `A group can have at most ${MAX_MEMBERS} people` },
        {
          validator: (m) => new Set(m.map((x) => x.name.toLowerCase())).size === m.length,
          message: 'Member names must be unique',
        },
      ],
    },
  },
  { timestamps: true }
);

groupSchema.methods.hasMember = function hasMember(memberId) {
  return this.members.some((m) => m._id.equals(memberId));
};

groupSchema.methods.me = function me() {
  return this.members.find((m) => m.isMe);
};

// ---------- Expense ----------
const shareSchema = new mongoose.Schema(
  {
    member: { type: ObjectId, required: true },
    amount: { type: Number, required: true, min: 0, validate: Number.isInteger },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    group: { type: ObjectId, ref: 'Group', required: true, index: true },
    // "settlement" = a repayment between two members ("A paid B back").
    kind: { type: String, enum: ['expense', 'settlement'], default: 'expense' },
    description: { type: String, required: true, trim: true, maxlength: 100 },
    // Integer paise. See splits.js for why.
    amount: {
      type: Number,
      required: true,
      min: [1, 'Amount must be more than zero'],
      validate: { validator: Number.isInteger, message: 'Amount must be whole paise' },
    },
    paidBy: { type: ObjectId, required: true },
    splitType: { type: String, enum: ['equal', 'exact'], default: 'equal' },
    shares: { type: [shareSchema], default: [] },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    date: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

expenseSchema.index({ group: 1, date: -1 });

const strip = { transform: (_d, ret) => { delete ret.__v; return ret; } };
groupSchema.set('toJSON', strip);
expenseSchema.set('toJSON', strip);

const Group = mongoose.model('Group', groupSchema);
const Expense = mongoose.model('Expense', expenseSchema);

module.exports = { Group, Expense, CATEGORIES, MAX_MEMBERS };
