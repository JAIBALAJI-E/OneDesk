const asyncHandler = require('../../core/asyncHandler');
const { findOwned, validBody, escapeRegex, startOfTodayUTC, ok } = require('../../core/helpers');
const { Subject, Task } = require('./study.models');

const DAY_MS = 86400000;

/** Whole days from today (UTC) until a stored date. */
const daysUntil = (date) => (date ? Math.round((date - startOfTodayUTC()) / DAY_MS) : null);

/** Makes sure a task's subject belongs to the user; "" / null mean "no subject". */
async function resolveSubject(subjectId, userId) {
  if (subjectId === undefined) return undefined;
  if (subjectId === null || subjectId === '') return null;
  await findOwned(Subject, subjectId, userId, 'Subject');
  return subjectId;
}

/** Converts the `due` filter into a dueDate condition. Dates are stored as UTC midnight. */
function dueCondition(due) {
  const today = startOfTodayUTC();
  const tomorrow = startOfTodayUTC(1);
  const weekEnd = startOfTodayUTC(8); // today + next 7 days
  switch (due) {
    case 'overdue': return { $lt: today };
    case 'today': return { $gte: today, $lt: tomorrow };
    case 'week': return { $gte: today, $lt: weekEnd };
    case 'later': return { $gte: weekEnd };
    case 'none': return null;
    default: return undefined;
  }
}

// ---------- subjects ----------

/** GET /api/study/subjects - with task progress and days until the exam. */
const listSubjects = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [subjects, counts] = await Promise.all([
    Subject.find({ user: userId }).sort({ examDate: 1, name: 1 }),
    Task.aggregate([
      { $match: { user: userId, subject: { $ne: null } } },
      {
        $group: {
          _id: '$subject',
          total: { $sum: 1 },
          done: { $sum: { $cond: ['$done', 1, 0] } },
          overdue: {
            // $type check first: in aggregation a *missing* dueDate compares as less
            // than any date, which would wrongly count undated tasks as overdue.
            $sum: {
              $cond: [
                { $and: [{ $not: ['$done'] }, { $eq: [{ $type: '$dueDate' }, 'date'] }, { $lt: ['$dueDate', startOfTodayUTC()] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const bySubject = new Map(counts.map((c) => [String(c._id), c]));
  ok(
    res,
    subjects.map((s) => {
      const c = bySubject.get(String(s._id)) || { total: 0, done: 0, overdue: 0 };
      return {
        ...s.toJSON(),
        progress: { total: c.total, done: c.done, overdue: c.overdue, percent: c.total ? Math.round((c.done / c.total) * 100) : 0 },
        daysToExam: daysUntil(s.examDate),
      };
    })
  );
});

const createSubject = asyncHandler(async (req, res) => {
  const data = validBody(req);
  const subject = await Subject.create({ ...data, user: req.user._id });
  ok(res, subject, 201);
});

const updateSubject = asyncHandler(async (req, res) => {
  const subject = await findOwned(Subject, req.params.id, req.user._id, 'Subject');
  subject.set(validBody(req, { requireSome: true }));
  await subject.save();
  ok(res, subject);
});

/** DELETE /api/study/subjects/:id - also deletes that subject's tasks. */
const deleteSubject = asyncHandler(async (req, res) => {
  const subject = await findOwned(Subject, req.params.id, req.user._id, 'Subject');
  const { deletedCount } = await Task.deleteMany({ user: req.user._id, subject: subject._id });
  await subject.deleteOne();
  ok(res, { id: subject._id, deletedTasks: deletedCount });
});

// ---------- tasks ----------

const SORTS = {
  due: { done: 1, dueDate: 1, priorityRank: 1, _id: 1 },
  priority: { done: 1, priorityRank: 1, dueDate: 1, _id: 1 },
  newest: { createdAt: -1, _id: -1 },
};

/** GET /api/study/tasks?subject=&status=open|done|all&due=&sort=&search= */
const listTasks = asyncHandler(async (req, res) => {
  const { subject, status = 'open', due, sort = 'due', search } = req.query;
  const filter = { user: req.user._id };

  if (subject) filter.subject = subject === 'none' ? null : subject;
  if (status !== 'all') filter.done = status === 'done';
  const dueFilter = dueCondition(due);
  if (dueFilter !== undefined) filter.dueDate = dueFilter;
  if (search) filter.title = new RegExp(escapeRegex(search), 'i');

  // Tasks with no due date go last when sorting by due date (MongoDB sorts null first).
  const tasks = await Task.find(filter).sort(SORTS[sort]).populate('subject', 'name color code').limit(500);
  if (sort === 'due') tasks.sort((a, b) => (a.done - b.done) || ((a.dueDate ? 0 : 1) - (b.dueDate ? 0 : 1)));
  ok(res, tasks);
});

const createTask = asyncHandler(async (req, res) => {
  const data = validBody(req);
  data.subject = await resolveSubject(data.subject, req.user._id);
  if (data.dueDate === '') data.dueDate = null;
  const task = await Task.create({ ...data, user: req.user._id });
  await task.populate('subject', 'name color code');
  ok(res, task, 201);
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await findOwned(Task, req.params.id, req.user._id, 'Task');
  const data = validBody(req, { requireSome: true });
  const subject = await resolveSubject(data.subject, req.user._id);
  if (subject !== undefined) data.subject = subject;
  if (data.dueDate === '') data.dueDate = null;
  task.set(data);
  await task.save();
  await task.populate('subject', 'name color code');
  ok(res, task);
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await findOwned(Task, req.params.id, req.user._id, 'Task');
  await task.deleteOne();
  ok(res, { id: task._id });
});

/** Study numbers used by both GET /api/study/overview and the home dashboard. */
async function studyOverview(userId) {
  const open = { user: userId, done: false };
  const [overdue, dueToday, dueThisWeek, completedThisWeek, exams, focus] = await Promise.all([
    Task.countDocuments({ ...open, dueDate: dueCondition('overdue') }),
    Task.countDocuments({ ...open, dueDate: dueCondition('today') }),
    Task.countDocuments({ ...open, dueDate: dueCondition('week') }),
    Task.countDocuments({ user: userId, done: true, completedAt: { $gte: startOfTodayUTC(-6) } }),
    Subject.find({ user: userId, examDate: { $gte: startOfTodayUTC() } }).sort({ examDate: 1 }).limit(5).select('name color examDate'),
    // What to work on now: overdue + due today, most urgent first.
    Task.find({ ...open, dueDate: { $lt: startOfTodayUTC(1) } })
      .sort({ dueDate: 1, priorityRank: 1 })
      .limit(6)
      .populate('subject', 'name color'),
  ]);
  return {
    overdue,
    dueToday,
    dueThisWeek,
    completedThisWeek,
    focus,
    upcomingExams: exams.map((s) => ({ ...s.toJSON(), daysToExam: daysUntil(s.examDate) })),
  };
}

/** GET /api/study/overview */
const overview = asyncHandler(async (req, res) => {
  ok(res, await studyOverview(req.user._id));
});

module.exports = {
  listSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  overview,
  studyOverview,
  dueCondition,
};
