import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { parseApiError } from '../../api/client';
import { groupsApi } from '../../api/services';
import { Alert, EmptyState, Field, FormActions, Spinner } from '../../components/common';
import Modal, { ConfirmDialog } from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import useForm from '../../hooks/useForm';
import { formatShortDate } from '../../utils/format';
import { formatMoney } from '../../utils/money';
import ExpenseForm, { CATEGORY_ICONS } from './ExpenseForm';

function AddMemberForm({ group, onSaved, onCancel }) {
  const f = useForm({
    initial: { name: '' },
    validate: ({ name }) => ({
      name: !name.trim() ? 'Name is required' : group.members.some((m) => m.name.toLowerCase() === name.trim().toLowerCase()) ? 'Already in the group' : undefined,
    }),
    onSubmit: async ({ name }) => onSaved(await groupsApi.update(group._id, { addMembers: [name.trim()] })),
  });
  return (
    <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
      <Alert>{f.formError}</Alert>
      <Field label="Name" name="name" error={f.errors.name}>
        <input {...f.bind('name')} maxLength={40} placeholder="e.g. Kabir" />
      </Field>
      <FormActions onCancel={onCancel} submitting={f.submitting} submitLabel="Add person" />
    </form>
  );
}

export default function GroupDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useAsync(() => groupsApi.get(id), [id]);

  const close = () => setModal(null);
  const run = async (fn, message) => {
    setBusy(true);
    try {
      await fn();
      if (message) toast.success(message);
      close();
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error && !data) {
    return (
      <div className="page">
        <Link to="/expenses" className="back-link">← All groups</Link>
        <Alert onRetry={reload}>{error}</Alert>
      </div>
    );
  }

  const { group, expenses, balances, settleUp, totalSpent, myBalance } = data;
  const nameOf = (memberId) => {
    const m = group.members.find((x) => x._id === memberId);
    return m ? (m.isMe ? 'You' : m.name) : 'Someone';
  };

  return (
    <div className="page">
      <Link to="/expenses" className="back-link">← All groups</Link>
      <div className="page__header">
        <div>
          <h1>{group.name}</h1>
          <p className="muted">
            {group.members.length} people · spent {formatMoney(totalSpent, { compact: true })} ·{' '}
            <strong className={myBalance > 0 ? 'text-good' : myBalance < 0 ? 'text-danger' : ''}>
              {myBalance === 0 ? "you're settled" : myBalance > 0 ? `you get back ${formatMoney(myBalance)}` : `you owe ${formatMoney(-myBalance)}`}
            </strong>
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn--danger-ghost" onClick={() => setModal({ kind: 'deleteGroup' })}>Delete group</button>
          <button type="button" className="btn btn--primary" onClick={() => setModal({ kind: 'expense' })}>+ Add expense</button>
        </div>
      </div>

      <div className="split-layout split-layout--right">
        <section className="card">
          <h2 className="card__title">Expenses</h2>
          {expenses.length === 0 ? (
            <EmptyState icon="🧾" title="No expenses yet" action={<button type="button" className="btn btn--primary" onClick={() => setModal({ kind: 'expense' })}>Add the first one</button>}>
              Add what someone paid for, and OneDesk works out who owes whom.
            </EmptyState>
          ) : (
            <ul className="expense-list">
              {expenses.map((e) => {
                const mine = e.shares.find((s) => group.members.find((m) => m.isMe && m._id === s.member));
                const iPaid = group.members.find((m) => m._id === e.paidBy)?.isMe;
                return (
                  <li key={e._id}>
                    <button
                      type="button"
                      className={`expense ${e.kind === 'settlement' ? 'expense--settlement' : ''}`}
                      onClick={() => setModal({ kind: e.kind === 'settlement' ? 'deleteExpense' : 'expense', item: e })}
                    >
                      <span className="expense__date">{formatShortDate(e.date)}</span>
                      <span className="expense__icon" aria-hidden="true">{e.kind === 'settlement' ? '⇄' : CATEGORY_ICONS[e.category]}</span>
                      <span className="expense__main">
                        <strong>{e.description}</strong>
                        <small className="muted">
                          {e.kind === 'settlement' ? 'Settlement' : `${nameOf(e.paidBy)} paid ${formatMoney(e.amount)}`}
                        </small>
                      </span>
                      <span className="expense__mine">
                        {e.kind === 'settlement' ? (
                          <strong>{formatMoney(e.amount)}</strong>
                        ) : iPaid ? (
                          <><small className="muted">you lent</small><strong className="text-good">{formatMoney(e.amount - (mine?.amount || 0))}</strong></>
                        ) : mine ? (
                          <><small className="muted">you borrowed</small><strong className="text-danger">{formatMoney(mine.amount)}</strong></>
                        ) : (
                          <small className="muted">not involved</small>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="stack">
          <section className="card">
            <h2 className="card__title">Settle up</h2>
            {settleUp.length === 0 ? (
              <p className="muted">Everyone is settled. ✓</p>
            ) : (
              <ul className="settle-list">
                {settleUp.map((t) => (
                  <li key={`${t.from}-${t.to}`}>
                    <span>
                      <strong>{nameOf(t.from)}</strong> → <strong>{nameOf(t.to)}</strong>
                      <span className="settle-list__amount">{formatMoney(t.amount)}</span>
                    </span>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      disabled={busy}
                      onClick={() => setModal({ kind: 'settle', item: t })}
                    >
                      Record payment
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="muted small">Fewest payments that clear every balance.</p>
          </section>

          <section className="card">
            <div className="card__head">
              <h2 className="card__title">Balances</h2>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setModal({ kind: 'member' })}>+ Person</button>
            </div>
            <ul className="balance-list">
              {balances.map((b) => (
                <li key={b.member}>
                  <span className="avatar avatar--sm" aria-hidden="true">{b.name[0].toUpperCase()}</span>
                  <span className="balance-list__name">{b.isMe ? `${b.name} (you)` : b.name}</span>
                  <span className={b.amount > 0 ? 'text-good' : b.amount < 0 ? 'text-danger' : 'muted'}>
                    {b.amount === 0 ? 'settled' : `${b.amount > 0 ? 'gets' : 'owes'} ${formatMoney(Math.abs(b.amount))}`}
                  </span>
                  {!b.isMe && b.amount === 0 && (
                    <button type="button" className="icon-btn icon-btn--sm" aria-label={`Remove ${b.name}`} onClick={() => setModal({ kind: 'removeMember', item: b })}>×</button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {modal?.kind === 'expense' && (
        <Modal title={modal.item ? 'Edit expense' : 'Add expense'} onClose={close} size="lg">
          <ExpenseForm
            group={group}
            expense={modal.item}
            onCancel={close}
            onDelete={() => setModal({ kind: 'deleteExpense', item: modal.item })}
            onSubmit={async (payload) => {
              if (modal.item) await groupsApi.updateExpense(group._id, modal.item._id, payload);
              else await groupsApi.addExpense(group._id, payload);
              toast.success(modal.item ? 'Expense saved' : `Added ${payload.description}`);
              close();
              reload();
            }}
          />
        </Modal>
      )}
      {modal?.kind === 'member' && (
        <Modal title="Add a person" onClose={close} size="sm">
          <AddMemberForm group={group} onCancel={close} onSaved={() => { toast.success('Person added'); close(); reload(); }} />
        </Modal>
      )}
      {modal?.kind === 'settle' && (
        <ConfirmDialog
          title="Record payment?"
          message={`${nameOf(modal.item.from)} paid ${nameOf(modal.item.to)} ${formatMoney(modal.item.amount)}. This is saved as a settlement and updates everyone's balance.`}
          confirmLabel="Record payment"
          tone="primary"
          busy={busy}
          onCancel={close}
          onConfirm={() => run(() => groupsApi.settle(group._id, modal.item), 'Payment recorded')}
        />
      )}
      {modal?.kind === 'deleteExpense' && (
        <ConfirmDialog
          title={modal.item.kind === 'settlement' ? 'Delete settlement?' : 'Delete expense?'}
          message={`"${modal.item.description}" (${formatMoney(modal.item.amount)}) will be removed and balances recalculated.`}
          confirmLabel="Delete"
          busy={busy}
          onCancel={close}
          onConfirm={() => run(() => groupsApi.removeExpense(group._id, modal.item._id), 'Deleted')}
        />
      )}
      {modal?.kind === 'removeMember' && (
        <ConfirmDialog
          title={`Remove ${modal.item.name}?`}
          message="Only people who aren't part of any expense can be removed."
          confirmLabel="Remove"
          busy={busy}
          onCancel={close}
          onConfirm={() => run(() => groupsApi.removeMember(group._id, modal.item.member), `${modal.item.name} removed`)}
        />
      )}
      {modal?.kind === 'deleteGroup' && (
        <ConfirmDialog
          title="Delete this group?"
          message={`${group.name} and all ${expenses.length} of its entries will be permanently deleted.`}
          confirmLabel="Delete group"
          busy={busy}
          onCancel={close}
          onConfirm={async () => {
            setBusy(true);
            try {
              await groupsApi.remove(group._id);
              toast.success(`Deleted ${group.name}`);
              navigate('/expenses', { replace: true });
            } catch (err) {
              toast.error(parseApiError(err).message);
              setBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}
