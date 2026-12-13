import { useState } from 'react';
import { Link } from 'react-router-dom';
import { parseApiError } from '../../api/client';
import { portfolioApi } from '../../api/services';
import { Alert, EmptyState, PageHeader, Spinner, Tabs } from '../../components/common';
import Modal, { ConfirmDialog } from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { dateRange } from '../../utils/format';
import { ItemForm, ProfileForm } from './PortfolioForms';

const SECTIONS = [
  { value: 'project', label: 'Projects', noun: 'project' },
  { value: 'experience', label: 'Experience', noun: 'experience' },
  { value: 'education', label: 'Education', noun: 'education' },
  { value: 'achievement', label: 'Achievements', noun: 'achievement' },
];

export const publicApiUrl = (username) => `${import.meta.env.VITE_API_URL || `${window.location.origin}/api`}/public/portfolio/${username}`;

function ItemCard({ item, onEdit }) {
  return (
    <button type="button" className={`item-card ${item.visible ? '' : 'is-hidden'}`} onClick={() => onEdit(item)}>
      <div className="item-card__head">
        <strong>{item.title}</strong>
        <span className="item-card__badges">
          {item.featured && <span className="pill pill--high">featured</span>}
          {!item.visible && <span className="pill">hidden</span>}
        </span>
      </div>
      <span className="muted">{[item.subtitle, item.meta].filter(Boolean).join(' · ')}</span>
      <span className="muted small">{dateRange(item.startDate, item.endDate, item.current)}</span>
      {item.tags.length > 0 && (
        <span className="chip-row">{item.tags.slice(0, 6).map((t) => <span key={t} className="chip">{t}</span>)}</span>
      )}
    </button>
  );
}

function ShareTab({ profile, onToggle, busy }) {
  const { user } = useAuth();
  const toast = useToast();
  const url = publicApiUrl(user.username);
  const example = `// On your portfolio website\nconst res = await fetch('${url}');\nconst { data } = await res.json();\n// data.projects, data.skills, data.experience …`;

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied');
    } catch {
      toast.error('Copy failed');
    }
  };

  return (
    <div className="stack">
      <section className="card">
        <h2 className="card__title">Resume</h2>
        <p>Your resume is generated from this page, so it always matches your portfolio. Open it and use your browser's <strong>Print → Save as PDF</strong>.</p>
        <Link to="/portfolio/resume" className="btn btn--primary align-start">Open printable resume</Link>
      </section>

      <section className="card">
        <div className="card__head">
          <h2 className="card__title">Public portfolio API</h2>
          <label className="switch">
            <input type="checkbox" checked={profile.isPublic} onChange={onToggle} disabled={busy} />
            <span>{profile.isPublic ? 'Public' : 'Private'}</span>
          </label>
        </div>
        <p className="muted">
          When public, your portfolio website can fetch your profile, skills and visible items as JSON, so you update things once, here.
          Your phone number and hidden items are never included.
        </p>
        <div className="copy-field">
          <code>{url}</code>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(url)}>Copy</button>
        </div>
        {profile.isPublic ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="small">Preview the JSON ↗</a>
        ) : (
          <p className="small text-warn">Turn on “Public” first. Until then this URL returns 404.</p>
        )}
        <pre className="code-block"><code>{example}</code></pre>
        <button type="button" className="btn btn--ghost btn--sm align-start" onClick={() => copy(example)}>Copy example</button>
      </section>
    </div>
  );
}

export default function PortfolioPage() {
  const toast = useToast();
  const [tab, setTab] = useState('profile');
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload, setData } = useAsync(() => portfolioApi.get(), []);

  if (loading && !data) return <Spinner />;
  if (error && !data) return <div className="page"><Alert onRetry={reload}>{error}</Alert></div>;

  const { profile, items } = data;
  const close = () => setModal(null);
  const section = SECTIONS.find((s) => s.value === tab);
  const sectionItems = section ? items.filter((i) => i.type === tab) : [];

  const saveProfile = async (payload) => {
    const updated = await portfolioApi.updateProfile(payload);
    setData((d) => ({ ...d, profile: updated }));
    toast.success('Profile saved');
  };

  const togglePublic = async () => {
    setBusy(true);
    try {
      await saveProfile({ isPublic: !profile.isPublic });
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <PageHeader
        title="Portfolio"
        subtitle="One source of truth for your portfolio website and your resume."
        actions={<Link to="/portfolio/resume" className="btn btn--ghost">View resume</Link>}
      />
      <Tabs
        label="Portfolio sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { value: 'profile', label: 'Profile' },
          ...SECTIONS.map((s) => ({ value: s.value, label: s.label, count: items.filter((i) => i.type === s.value).length })),
          { value: 'share', label: 'Share & resume' },
        ]}
      />

      {tab === 'profile' && (
        <section className="card">
          <ProfileForm key={profile.updatedAt} profile={profile} onSubmit={saveProfile} />
        </section>
      )}

      {section && (
        <section className="card">
          <div className="card__head">
            <h2 className="card__title">{section.label}</h2>
            <button type="button" className="btn btn--primary btn--sm" onClick={() => setModal({ kind: 'item' })}>+ Add {section.noun}</button>
          </div>
          {sectionItems.length === 0 ? (
            <EmptyState icon="◆" title={`No ${section.label.toLowerCase()} yet`}>
              {tab === 'project' ? 'Projects are the heart of a student portfolio. Add your best 2-4.' : `Add your ${section.noun} so it shows on your resume.`}
            </EmptyState>
          ) : (
            <div className="item-grid">
              {sectionItems.map((i) => <ItemCard key={i._id} item={i} onEdit={(item) => setModal({ kind: 'item', item })} />)}
            </div>
          )}
        </section>
      )}

      {tab === 'share' && <ShareTab profile={profile} onToggle={togglePublic} busy={busy} />}

      {modal?.kind === 'item' && (
        <Modal title={`${modal.item ? 'Edit' : 'Add'} ${section.noun}`} onClose={close} size="lg">
          <ItemForm
            type={tab}
            item={modal.item}
            onCancel={close}
            onDelete={() => setModal({ kind: 'delete', item: modal.item })}
            onSubmit={async (payload) => {
              if (modal.item) await portfolioApi.updateItem(modal.item._id, payload);
              else await portfolioApi.createItem(payload);
              toast.success(modal.item ? 'Saved' : `Added ${payload.title}`);
              close();
              reload();
            }}
          />
        </Modal>
      )}
      {modal?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete this entry?"
          message={`"${modal.item.title}" will be removed from your portfolio and resume. Tip: untick "Visible" instead to hide it without deleting.`}
          confirmLabel="Delete"
          onCancel={close}
          onConfirm={async () => {
            try {
              await portfolioApi.removeItem(modal.item._id);
              toast.success('Deleted');
              close();
              reload();
            } catch (err) {
              toast.error(parseApiError(err).message);
            }
          }}
        />
      )}
    </div>
  );
}

