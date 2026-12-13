import { useState } from 'react';
import { parseApiError } from '../../api/client';
import { studyApi } from '../../api/services';
import { Alert, EmptyState, Field, FormActions, PageHeader, Spinner, Tabs } from '../../components/common';
import Modal, { ConfirmDialog } from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import useDebounce from '../../hooks/useDebounce';
import useForm from '../../hooks/useForm';
import { capitalize, formatDate, relativeDay, toInputDate, todayInputDate, daysUntil } from '../../utils/format';
import { validateSubject, validateTask } from '../../utils/validation';

const TASK_TYPES = ['study', 'assignment', 'exam', 'lab', 'project', 'other'];
const PRIORITIES = ['high', 'medium', 'low'];
const COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f97316', '#e11d48', '#a855f7', '#eab308', '#64748b'];
const DUE_FILTERS = [
  { value: '', label: 'Any due date' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Due today' },
  { value: 'week', label: 'Next 7 days' },
  { value: 'later', label: 'Later' },
  { value: 'none', label: 'No due date' },
];

// ---------------------------------------------------------------------------
function SubjectForm({ subject, onSaved, onCancel }) {
  const f = useForm({
    initial: { name: subject?.name || '', code: subject?.code || '', color: subject?.color || COLORS[0], examDate: toInputDate(subject?.examDate) },
    validate: validateSubject,
    onSubmit: async (v) => {
      const payload = { name: v.name.trim(), code: v.code.trim(), color: v.color, examDate: v.examDate || null };
      onSaved(subject ? await studyApi.updateSubject(subject._id, payload) : await studyApi.createSubject(payload));
    },
  });
  return (
    <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
      <Alert>{f.formError}</Alert>
      <div className="form-grid">
        <Field label="Subject name" name="name" error={f.errors.name} required>
          <input {...f.bind('name')} placeholder="e.g. Operating Systems" maxLength={60} />
        </Field>
        <Field label="Course code" name="code" error={f.errors.code}>
          <input {...f.bind('code')} placeholder="e.g. CS302" maxLength={20} />
        </Field>
        <Field label="Exam date" name="examDate" error={f.errors.examDate} hint="Shows a countdown on your dashboard">
          <input {...f.bind('examDate')} type="date" />
        </Field>
        <Field label="Colour" name="color">
          <div className="swatches" role="radiogroup" aria-label="Colour">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={f.values.color === c}
                aria-label={c}
                className={`swatch ${f.values.color === c ? 'is-active' : ''}`}
                style={{ background: c }}
                onClick={() => f.setField('color', c)}
              />
            ))}
          </div>
        </Field>
      </div>
      <FormActions onCancel={onCancel} submitting={f.submitting} submitLabel={subject ? 'Save subject' : 'Add subject'} />
    </form>
  );
}

function TaskForm({ task, subjects, defaultSubject, onSaved, onCancel, onDelete }) {
  const f = useForm({
    initial: {
      title: task?.title || '',
      subject: task?.subject?._id || defaultSubject || '',
      type: task?.type || 'study',
      priority: task?.priority || 'medium',
      dueDate: task ? toInputDate(task.dueDate) : todayInputDate(),
      notes: task?.notes || '',
    },
    validate: validateTask,
    onSubmit: async (v) => {
      const payload = { ...v, title: v.title.trim(), notes: v.notes.trim(), subject: v.subject || null, dueDate: v.dueDate || null };
      onSaved(task ? await studyApi.updateTask(task._id, payload) : await studyApi.createTask(payload));
    },
  });
  return (
    <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
      <Alert>{f.formError}</Alert>
      <Field label="Task" name="title" error={f.errors.title} required>
        <input {...f.bind('title')} placeholder="e.g. Finish DBMS assignment 3" maxLength={120} />
      </Field>
      <div className="form-grid">
        <Field label="Subject" name="subject" error={f.errors.subject}>
          <select {...f.bind('subject')}>
            <option value="">General (no subject)</option>
            {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Due date" name="dueDate" error={f.errors.dueDate}>
          <input {...f.bind('dueDate')} type="date" />
        </Field>
        <Field label="Type" name="type">
          <select {...f.bind('type')}>{TASK_TYPES.map((t) => <option key={t} value={t}>{capitalize(t)}</option>)}</select>
        </Field>
        <Field label="Priority" name="priority">
          <select {...f.bind('priority')}>{PRIORITIES.map((p) => <option key={p} value={p}>{capitalize(p)}</option>)}</select>
        </Field>
      </div>
      <Field label="Notes" name="notes" error={f.errors.notes}>
        <textarea {...f.bind('notes')} rows={3} maxLength={1000} placeholder="Chapters, links, questions to ask…" />
      </Field>
      <FormActions
        onCancel={onCancel}
        submitting={f.submitting}
        submitLabel={task ? 'Save task' : 'Add task'}
        extra={task && <button type="button" className="btn btn--danger-ghost" onClick={onDelete}>Delete</button>}
      />
    </form>
  );
}

// ---------------------------------------------------------------------------
function TaskRow({ task, onToggle, onOpen }) {
  const days = daysUntil(task.dueDate);
  const tone = task.done || days === null ? '' : days < 0 ? 'text-danger' : days === 0 ? 'text-warn' : '';
  return (
    <li className={`task ${task.done ? 'task--done' : ''}`}>
      <input type="checkbox" checked={task.done} onChange={() => onToggle(task)} aria-label={`Mark "${task.title}" ${task.done ? 'not done' : 'done'}`} />
      <button type="button" className="task__body" onClick={() => onOpen(task)}>
        <span className="task__title">{task.title}</span>
        <span className="task__meta">
          {task.subject && (
            <span className="task__subject">
              <span className="dot" style={{ background: task.subject.color }} /> {task.subject.code || task.subject.name}
            </span>
          )}
          <span className={`pill pill--${task.priority}`}>{task.priority}</span>
          <span className="muted">{task.type}</span>
        </span>
      </button>
      <span className={`task__due ${tone}`} title={formatDate(task.dueDate)}>
        {task.dueDate ? relativeDay(task.dueDate) : <span className="muted">no date</span>}
      </span>
    </li>
  );
}

export default function StudyPage() {
  const toast = useToast();
  const [filters, setFilters] = useState({ subject: '', status: 'open', due: '', search: '' });
  const search = useDebounce(filters.search.trim());
  const [modal, setModal] = useState(null); // { kind: 'task'|'subject'|'deleteSubject'|'deleteTask', item? }

  const subjects = useAsync(() => studyApi.subjects(), []);
  const tasks = useAsync(
    () => studyApi.tasks({ subject: filters.subject || undefined, status: filters.status, due: filters.due || undefined, search: search || undefined }),
    [filters.subject, filters.status, filters.due, search]
  );

  const refresh = () => {
    tasks.reload();
    subjects.reload();
  };
  const close = () => setModal(null);

  const toggle = async (task) => {
    tasks.setData((list) => list.map((t) => (t._id === task._id ? { ...t, done: !t.done } : t))); // optimistic
    try {
      await studyApi.updateTask(task._id, { done: !task.done });
      if (!task.done) toast.success('Nice, task done');
      refresh();
    } catch (err) {
      toast.error(parseApiError(err).message);
      tasks.reload();
    }
  };

  const remove = async () => {
    try {
      if (modal.kind === 'deleteSubject') {
        const r = await studyApi.removeSubject(modal.item._id);
        toast.success(`Deleted ${modal.item.name}${r.deletedTasks ? ` and ${r.deletedTasks} task(s)` : ''}`);
        if (filters.subject === modal.item._id) setFilters((f) => ({ ...f, subject: '' }));
      } else {
        await studyApi.removeTask(modal.item._id);
        toast.success('Task deleted');
      }
      close();
      refresh();
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const subjectList = subjects.data || [];
  const selectedSubject = subjectList.find((s) => s._id === filters.subject);

  return (
    <div className="page">
      <PageHeader
        title="Study planner"
        subtitle="Subjects, deadlines and exam countdowns."
        actions={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setModal({ kind: 'subject' })}>+ Subject</button>
            <button type="button" className="btn btn--primary" onClick={() => setModal({ kind: 'task' })}>+ Task</button>
          </>
        }
      />

      <div className="split-layout">
        <aside className="card subject-panel" aria-label="Subjects">
          <h2 className="card__title">Subjects</h2>
          <button type="button" className={`subject ${!filters.subject ? 'is-active' : ''}`} onClick={() => setFilters((f) => ({ ...f, subject: '' }))}>
            <span className="subject__name">All subjects</span>
          </button>
          <button type="button" className={`subject ${filters.subject === 'none' ? 'is-active' : ''}`} onClick={() => setFilters((f) => ({ ...f, subject: 'none' }))}>
            <span className="subject__name">General</span>
          </button>
          {subjects.loading && !subjects.data && <Spinner inline />}
          <Alert onRetry={subjects.reload}>{subjects.error}</Alert>
          {subjectList.map((s) => (
            <div key={s._id} className={`subject ${filters.subject === s._id ? 'is-active' : ''}`}>
              <button type="button" className="subject__main" onClick={() => setFilters((f) => ({ ...f, subject: s._id }))}>
                <span className="subject__name">
                  <span className="dot" style={{ background: s.color }} /> {s.name}
                </span>
                <span className="subject__meta muted">
                  {s.progress.done}/{s.progress.total} done
                  {s.progress.overdue > 0 && <span className="text-danger"> · {s.progress.overdue} overdue</span>}
                  {s.daysToExam !== null && s.daysToExam >= 0 && (
                    <span className={s.daysToExam <= 3 ? 'text-warn' : ''}> · exam {s.daysToExam === 0 ? 'today' : `in ${s.daysToExam}d`}</span>
                  )}
                </span>
                <span className="progress progress--thin"><span style={{ width: `${s.progress.percent}%`, background: s.color }} /></span>
              </button>
              <div className="subject__actions">
                <button type="button" className="icon-btn icon-btn--sm" aria-label={`Edit ${s.name}`} onClick={() => setModal({ kind: 'subject', item: s })}>✎</button>
                <button type="button" className="icon-btn icon-btn--sm" aria-label={`Delete ${s.name}`} onClick={() => setModal({ kind: 'deleteSubject', item: s })}>×</button>
              </div>
            </div>
          ))}
          {subjects.data && subjectList.length === 0 && <p className="muted small">Add your semester subjects to track progress and exams.</p>}
        </aside>

        <section className="card">
          <div className="toolbar">
            <Tabs
              label="Task status"
              active={filters.status}
              onChange={(status) => setFilters((f) => ({ ...f, status }))}
              tabs={[{ value: 'open', label: 'To do' }, { value: 'done', label: 'Done' }, { value: 'all', label: 'All' }]}
            />
            <span className="spacer" />
            <select aria-label="Due date filter" value={filters.due} onChange={(e) => setFilters((f) => ({ ...f, due: e.target.value }))}>
              {DUE_FILTERS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
            <input
              type="search"
              aria-label="Search tasks"
              placeholder="Search tasks…"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              className="toolbar__search"
            />
          </div>

          <Alert onRetry={tasks.reload}>{tasks.error}</Alert>
          {tasks.loading && !tasks.data ? (
            <Spinner />
          ) : tasks.data?.length === 0 ? (
            <EmptyState
              icon="✎"
              title={filters.status === 'done' ? 'Nothing completed yet' : 'No tasks here'}
              action={filters.status !== 'done' && <button type="button" className="btn btn--primary" onClick={() => setModal({ kind: 'task' })}>Add a task</button>}
            >
              {selectedSubject ? `No matching tasks for ${selectedSubject.name}.` : 'Try a different filter, or add something to do.'}
            </EmptyState>
          ) : (
            <ul className={`task-list ${tasks.loading ? 'is-refreshing' : ''}`}>
              {(tasks.data || []).map((t) => (
                <TaskRow key={t._id} task={t} onToggle={toggle} onOpen={(item) => setModal({ kind: 'task', item })} />
              ))}
            </ul>
          )}
        </section>
      </div>

      {modal?.kind === 'task' && (
        <Modal title={modal.item ? 'Edit task' : 'New task'} onClose={close}>
          <TaskForm
            task={modal.item}
            subjects={subjectList}
            defaultSubject={filters.subject !== 'none' ? filters.subject : ''}
            onCancel={close}
            onDelete={() => setModal({ kind: 'deleteTask', item: modal.item })}
            onSaved={(t) => {
              toast.success(modal.item ? 'Task saved' : `Added "${t.title}"`);
              close();
              refresh();
            }}
          />
        </Modal>
      )}
      {modal?.kind === 'subject' && (
        <Modal title={modal.item ? 'Edit subject' : 'New subject'} onClose={close}>
          <SubjectForm
            subject={modal.item}
            onCancel={close}
            onSaved={(s) => {
              toast.success(modal.item ? 'Subject saved' : `Added ${s.name}`);
              close();
              refresh();
            }}
          />
        </Modal>
      )}
      {(modal?.kind === 'deleteSubject' || modal?.kind === 'deleteTask') && (
        <ConfirmDialog
          title={modal.kind === 'deleteSubject' ? 'Delete subject?' : 'Delete task?'}
          message={
            modal.kind === 'deleteSubject'
              ? `This deletes ${modal.item.name} and all ${modal.item.progress.total} of its tasks.`
              : `"${modal.item.title}" will be permanently deleted.`
          }
          confirmLabel="Delete"
          onConfirm={remove}
          onCancel={close}
        />
      )}
    </div>
  );
}

export { TaskForm, SubjectForm };
