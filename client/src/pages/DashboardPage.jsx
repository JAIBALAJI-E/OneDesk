import { Link } from 'react-router-dom';
import { parseApiError } from '../api/client';
import { dashboardApi, studyApi } from '../api/services';
import { Alert, Spinner } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useAsync from '../hooks/useAsync';
import { relativeDay } from '../utils/format';
import { formatMoney } from '../utils/money';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function StatCard({ to, label, value, detail, tone }) {
  return (
    <Link to={to} className={`stat-card ${tone ? `stat-card--${tone}` : ''}`}>
      <span className="stat-card__label">{label}</span>
      <span className="stat-card__value">{value}</span>
      {detail && <span className="stat-card__detail">{detail}</span>}
    </Link>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload, setData } = useAsync(() => dashboardApi.get(), []);

  const completeTask = async (task) => {
    // Optimistic: remove it from the focus list immediately, roll back on failure.
    const previous = data;
    setData((d) => ({ ...d, study: { ...d.study, focus: d.study.focus.filter((t) => t._id !== task._id) } }));
    try {
      await studyApi.updateTask(task._id, { done: true });
      toast.success(`Done: ${task.title}`);
      reload();
    } catch (err) {
      setData(previous);
      toast.error(parseApiError(err).message);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error && !data) return <div className="page"><Alert onRetry={reload}>{error}</Alert></div>;

  const { study, money, snippets, portfolio } = data;
  const net = money.owedToMe - money.iOwe;

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>{greeting()}, {user.name.split(' ')[0]}</h1>
          <p className="muted">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
      </div>

      <div className="stat-grid">
        <StatCard
          to="/study"
          label="Study"
          value={study.overdue + study.dueToday}
          detail={study.overdue ? `${study.overdue} overdue · ${study.dueToday} due today` : `${study.dueToday} due today · ${study.dueThisWeek} this week`}
          tone={study.overdue ? 'warn' : undefined}
        />
        <StatCard
          to="/expenses"
          label="Balance"
          value={formatMoney(net, { compact: true, sign: true })}
          detail={net === 0 ? 'All settled up' : `owed ${formatMoney(money.owedToMe, { compact: true })} · you owe ${formatMoney(money.iOwe, { compact: true })}`}
          tone={net < 0 ? 'danger' : net > 0 ? 'good' : undefined}
        />
        <StatCard to="/snippets" label="Snippets" value={snippets.total} detail="saved for reuse" />
        <StatCard to="/portfolio" label="Portfolio" value={`${portfolio.completeness}%`} detail={portfolio.isPublic ? 'complete · public' : 'complete · private'} />
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="card__head">
            <h2>Focus now</h2>
            <Link to="/study" className="card__link">All tasks →</Link>
          </div>
          {study.focus.length === 0 ? (
            <p className="muted">Nothing overdue or due today. 🎉</p>
          ) : (
            <ul className="check-list">
              {study.focus.map((t) => (
                <li key={t._id}>
                  <input type="checkbox" id={`focus-${t._id}`} onChange={() => completeTask(t)} aria-label={`Mark "${t.title}" done`} />
                  <label htmlFor={`focus-${t._id}`}>
                    <span>{t.title}</span>
                    <small className="muted">
                      {t.subject && <span className="dot" style={{ background: t.subject.color }} />}
                      {t.subject?.name || 'General'} ·{' '}
                      <span className={relativeDay(t.dueDate).includes('ago') || relativeDay(t.dueDate) === 'yesterday' ? 'text-danger' : ''}>
                        due {relativeDay(t.dueDate)}
                      </span>
                    </small>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card__head">
            <h2>Upcoming exams</h2>
          </div>
          {study.upcomingExams.length === 0 ? (
            <p className="muted">No exam dates set. Add them to your subjects.</p>
          ) : (
            <ul className="exam-list">
              {study.upcomingExams.map((s) => (
                <li key={s._id}>
                  <span className="dot" style={{ background: s.color }} />
                  <span className="exam-list__name">{s.name}</span>
                  <span className={`countdown ${s.daysToExam <= 3 ? 'countdown--soon' : ''}`}>
                    {s.daysToExam === 0 ? 'Today' : `${s.daysToExam}d`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card__head">
            <h2>Groups</h2>
            <Link to="/expenses" className="card__link">Open →</Link>
          </div>
          {money.topGroups.length === 0 ? (
            <p className="muted">No groups yet. Start one for your next trip or your room.</p>
          ) : (
            <ul className="simple-list">
              {money.topGroups.map((g) => (
                <li key={g._id}>
                  <Link to={`/expenses/${g._id}`}>{g.name}</Link>
                  <span className={g.myBalance > 0 ? 'text-good' : g.myBalance < 0 ? 'text-danger' : 'muted'}>
                    {g.myBalance === 0 ? 'settled' : g.myBalance > 0 ? `owed ${formatMoney(g.myBalance, { compact: true })}` : `you owe ${formatMoney(-g.myBalance, { compact: true })}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card__head">
            <h2>Portfolio checklist</h2>
            <Link to="/portfolio" className="card__link">Edit →</Link>
          </div>
          <div className="progress" aria-label={`Portfolio ${portfolio.completeness}% complete`}>
            <span style={{ width: `${portfolio.completeness}%` }} />
          </div>
          <ul className="todo-list">
            {portfolio.checklist.map((c) => (
              <li key={c.key} className={c.done ? 'is-done' : ''}>
                <span aria-hidden="true">{c.done ? '✓' : '○'}</span> {c.label}
              </li>
            ))}
          </ul>
        </section>

        <section className="card dash-grid__wide">
          <div className="card__head">
            <h2>Recent snippets</h2>
            <Link to="/snippets" className="card__link">Vault →</Link>
          </div>
          {snippets.recent.length === 0 ? (
            <p className="muted">Save commands and code you keep Googling.</p>
          ) : (
            <ul className="simple-list">
              {snippets.recent.map((s) => (
                <li key={s._id}>
                  <Link to={`/snippets?search=${encodeURIComponent(s.title)}`}>
                    {s.pinned && '📌 '}
                    {s.title}
                  </Link>
                  <span className="muted">{s.language || s.kind}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
