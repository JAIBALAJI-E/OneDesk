import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { groupsApi } from '../../api/services';
import { Alert, EmptyState, Field, FormActions, PageHeader, Spinner } from '../../components/common';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import useForm from '../../hooks/useForm';
import { formatMoney } from '../../utils/money';
import { validateGroup } from '../../utils/validation';

function GroupForm({ onCreated, onCancel }) {
  const f = useForm({
    initial: { name: '', members: ['', ''] },
    validate: validateGroup,
    onSubmit: async (v) => onCreated(await groupsApi.create({ name: v.name.trim(), members: v.members.map((m) => m.trim()).filter(Boolean) })),
  });
  const setMember = (i, value) => f.setField('members', f.values.members.map((m, j) => (j === i ? value : m)));

  return (
    <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
      <Alert>{f.formError}</Alert>
      <Field label="Group name" name="name" error={f.errors.name} required>
        <input {...f.bind('name')} placeholder="e.g. Goa trip, Room 204, Project team" maxLength={60} />
      </Field>
      <Field label="People (you're added automatically)" name="members" error={f.errors.members}>
        <div className="stack">
          {f.values.members.map((m, i) => (
            <div key={i} className="row">
              <input
                name={i === 0 ? 'members' : `member-${i}`}
                aria-label={`Person ${i + 1}`}
                value={m}
                onChange={(e) => setMember(i, e.target.value)}
                placeholder={`Friend ${i + 1}`}
                maxLength={40}
              />
              {f.values.members.length > 1 && (
                <button type="button" className="icon-btn" aria-label={`Remove person ${i + 1}`} onClick={() => f.setField('members', f.values.members.filter((_, j) => j !== i))}>
                  ×
                </button>
              )}
            </div>
          ))}
          {f.values.members.length < 19 && (
            <button type="button" className="btn btn--ghost btn--sm align-start" onClick={() => f.setField('members', [...f.values.members, ''])}>
              + Add person
            </button>
          )}
        </div>
      </Field>
      <FormActions onCancel={onCancel} submitting={f.submitting} submitLabel="Create group" />
    </form>
  );
}

export default function GroupsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const { data: groups, loading, error, reload } = useAsync(() => groupsApi.list(), []);

  const owed = (groups || []).reduce((s, g) => s + Math.max(g.myBalance, 0), 0);
  const owe = (groups || []).reduce((s, g) => s + Math.max(-g.myBalance, 0), 0);

  return (
    <div className="page">
      <PageHeader
        title="Expenses"
        subtitle="Split bills with friends and settle up with the fewest payments."
        actions={<button type="button" className="btn btn--primary" onClick={() => setCreating(true)}>+ New group</button>}
      />

      {groups?.length > 0 && (
        <div className="stat-grid stat-grid--3">
          <div className="stat-card"><span className="stat-card__label">You are owed</span><span className="stat-card__value text-good">{formatMoney(owed, { compact: true })}</span></div>
          <div className="stat-card"><span className="stat-card__label">You owe</span><span className="stat-card__value text-danger">{formatMoney(owe, { compact: true })}</span></div>
          <div className="stat-card"><span className="stat-card__label">Groups</span><span className="stat-card__value">{groups.length}</span></div>
        </div>
      )}

      <Alert onRetry={reload}>{error}</Alert>
      {loading && !groups ? (
        <Spinner />
      ) : groups?.length === 0 ? (
        <div className="card">
          <EmptyState icon="₹" title="No groups yet" action={<button type="button" className="btn btn--primary" onClick={() => setCreating(true)}>Create your first group</button>}>
            A group is any set of people you share costs with: a trip, your hostel room, a project team.
          </EmptyState>
        </div>
      ) : (
        <div className="group-grid">
          {(groups || []).map((g) => (
            <Link key={g._id} to={`/expenses/${g._id}`} className="group-card">
              <div className="group-card__top">
                <h2>{g.name}</h2>
                <span className="muted small">{g.members.length} people · {g.expenseCount} entries</span>
              </div>
              <div className="avatars" aria-hidden="true">
                {g.members.slice(0, 5).map((m) => <span key={m._id} className="avatar avatar--sm" title={m.name}>{m.name[0].toUpperCase()}</span>)}
                {g.members.length > 5 && <span className="avatar avatar--sm avatar--more">+{g.members.length - 5}</span>}
              </div>
              <div className="group-card__foot">
                <span className="muted small">Spent {formatMoney(g.totalSpent, { compact: true })}</span>
                <strong className={g.myBalance > 0 ? 'text-good' : g.myBalance < 0 ? 'text-danger' : 'muted'}>
                  {g.myBalance === 0 ? 'Settled' : g.myBalance > 0 ? `You get ${formatMoney(g.myBalance, { compact: true })}` : `You owe ${formatMoney(-g.myBalance, { compact: true })}`}
                </strong>
              </div>
            </Link>
          ))}
        </div>
      )}

      {creating && (
        <Modal title="New group" onClose={() => setCreating(false)}>
          <GroupForm
            onCancel={() => setCreating(false)}
            onCreated={(g) => {
              toast.success(`Created ${g.name}`);
              navigate(`/expenses/${g._id}`);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
