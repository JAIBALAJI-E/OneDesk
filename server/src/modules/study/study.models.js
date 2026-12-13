const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const TASK_TYPES = ['assignment', 'exam', 'study', 'lab', 'project', 'other'];
const PRIORITIES = ['low', 'medium', 'high'];
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

const subjectSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: [true, 'Subject name is required'], trim: true, maxlength: 60 },
    // Lowercased copy of `name` backing the case-insensitive unique index below.
    // (A plain field works on every MongoDB-compatible server; collation indexes don't.)
    nameKey: { type: String, select: false },
    code: { type: String, trim: true, maxlength: 20, default: '' }, // e.g. "CS301"
    color: { type: String, match: [/^#[0-9a-fA-F]{6}$/, 'Color must be a hex value like #4f46e5'], default: '#4f46e5' },
    examDate: { type: Date },
  },
  { timestamps: true }
);
// One subject name per user, case-insensitive ("DBMS" and "dbms" clash).
subjectSchema.index({ user: 1, nameKey: 1 }, { unique: true });
subjectSchema.pre('validate', function syncNameKey(next) {
  if (this.name) this.nameKey = this.name.trim().toLowerCase();
  next();
});

const taskSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    subject: { type: ObjectId, ref: 'Subject', default: null }, // null = general task
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    type: { type: String, enum: TASK_TYPES, default: 'study' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    // Numeric copy of priority so the database can sort high -> low.
    priorityRank: { type: Number, default: 1, select: false },
    dueDate: { type: Date },
    done: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);
taskSchema.index({ user: 1, done: 1, dueDate: 1 });
taskSchema.index({ user: 1, subject: 1 });

taskSchema.pre('save', function syncDerivedFields(next) {
  this.priorityRank = PRIORITY_RANK[this.priority];
  if (this.isModified('done')) this.completedAt = this.done ? new Date() : null;
  next();
});

const strip = { transform: (_d, ret) => { delete ret.__v; delete ret.priorityRank; delete ret.nameKey; return ret; } };
subjectSchema.set('toJSON', strip);
taskSchema.set('toJSON', strip);

const Subject = mongoose.model('Subject', subjectSchema);
const Task = mongoose.model('Task', taskSchema);

module.exports = { Subject, Task, TASK_TYPES, PRIORITIES };
