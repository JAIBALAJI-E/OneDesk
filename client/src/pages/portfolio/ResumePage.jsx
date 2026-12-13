import { Link } from 'react-router-dom';
import { portfolioApi } from '../../api/services';
import { Alert, Spinner } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import useAsync from '../../hooks/useAsync';
import { dateRange } from '../../utils/format';

function Entry({ item, showDescription }) {
  return (
    <div className="r-entry">
      <div className="r-entry__head">
        <div>
          <strong>{item.title}</strong>
          {item.subtitle && <span> · {item.subtitle}</span>}
          {item.meta && <span className="r-muted"> · {item.meta}</span>}
        </div>
        <span className="r-muted r-date">{dateRange(item.startDate, item.endDate, item.current)}</span>
      </div>
      {(item.repoUrl || item.url) && (
        <div className="r-links r-muted">{[item.repoUrl, item.url].filter(Boolean).map((u) => u.replace(/^https?:\/\//, '')).join('  ·  ')}</div>
      )}
      {showDescription && item.description && !item.bullets.length && <p>{item.description}</p>}
      {item.bullets.length > 0 && (
        <ul>{item.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
      )}
      {item.tags.length > 0 && <div className="r-tags r-muted">{item.tags.join(' · ')}</div>}
    </div>
  );
}

function Section({ title, items, showDescription }) {
  if (!items.length) return null;
  return (
    <section className="r-section">
      <h2>{title}</h2>
      {items.map((i) => <Entry key={i._id} item={i} showDescription={showDescription} />)}
    </section>
  );
}

/**
 * Print-ready resume built from portfolio data (visible items only).
 * Print -> "Save as PDF" in the browser produces the file; no PDF library needed.
 */
export default function ResumePage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(() => portfolioApi.get(), []);

  if (loading && !data) return <Spinner />;
  if (error) return <div className="page"><Alert onRetry={reload}>{error}</Alert></div>;

  const { profile, items } = data;
  const visible = items.filter((i) => i.visible);
  const of = (type) => visible.filter((i) => i.type === type);
  const contact = [profile.contactEmail || user.email, profile.phone, profile.location, ...profile.links.map((l) => l.url.replace(/^https?:\/\//, ''))].filter(Boolean);

  return (
    <div className="resume-wrap">
      <div className="resume-toolbar no-print">
        <Link to="/portfolio" className="btn btn--ghost">← Back to portfolio</Link>
        <span className="muted small">Tip: in the print dialog choose “Save as PDF” and turn off headers/footers.</span>
        <button type="button" className="btn btn--primary" onClick={() => window.print()}>Print / Save as PDF</button>
      </div>

      <article className="resume">
        <header className="r-header">
          <h1>{user.name}</h1>
          {profile.headline && <p className="r-headline">{profile.headline}</p>}
          <p className="r-contact">{contact.join('  |  ')}</p>
        </header>

        {profile.summary && (
          <section className="r-section">
            <h2>Summary</h2>
            <p>{profile.summary}</p>
          </section>
        )}
        <Section title="Education" items={of('education')} />
        {profile.skills.length > 0 && (
          <section className="r-section">
            <h2>Skills</h2>
            <dl className="r-skills">
              {profile.skills.map((s) => (
                <div key={s.category}>
                  <dt>{s.category}:</dt>
                  <dd>{s.items.join(', ')}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <Section title="Experience" items={of('experience')} showDescription />
        <Section title="Projects" items={of('project')} showDescription />
        <Section title="Achievements" items={of('achievement')} showDescription />

        {visible.length === 0 && !profile.summary && (
          <p className="r-muted no-print">Your resume is empty. Add a profile and some entries on the Portfolio page.</p>
        )}
      </article>
    </div>
  );
}
