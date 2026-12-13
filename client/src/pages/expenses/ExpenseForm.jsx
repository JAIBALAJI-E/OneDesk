import { Alert, Field, FormActions, Tabs } from '../../components/common';
import useForm from '../../hooks/useForm';
import { capitalize, toInputDate, todayInputDate } from '../../utils/format';
import { formatMoney, paiseToInput, previewEqualSplit, rupeesToPaise } from '../../utils/money';
import { validateExpense } from '../../utils/validation';

export const CATEGORIES = ['food', 'travel', 'stay', 'shopping', 'entertainment', 'utilities', 'other'];
export const CATEGORY_ICONS = { food: '🍽', travel: '🚕', stay: '🏨', shopping: '🛍', entertainment: '🎬', utilities: '💡', other: '•' };

function initialValues(group, expense) {
  const me = group.members.find((m) => m.isMe);
  const shares = Object.fromEntries(group.members.map((m) => [m._id, '']));
  if (expense?.splitType === 'exact') expense.shares.forEach((s) => { shares[s.member] = paiseToInput(s.amount); });
  return {
    description: expense?.description || '',
    amount: expense ? paiseToInput(expense.amount) : '',
    paidBy: expense?.paidBy || me?._id || '',
    category: expense?.category || 'food',
    date: expense ? toInputDate(expense.date) : todayInputDate(),
    splitType: expense?.splitType || 'equal',
    participants: expense ? expense.shares.map((s) => s.member) : group.members.map((m) => m._id),
    shares,
  };
}

/**
 * Add/edit an expense. Amounts are typed in rupees and sent to the API as
 * integer paise. The equal-split preview mirrors the server's rounding.
 */
export default function ExpenseForm({ group, expense, onSubmit, onCancel, onDelete }) {
  const f = useForm({
    initial: initialValues(group, expense),
    validate: (v) => validateExpense(v, { memberCount: group.members.length }),
    onSubmit: (v) => {
      const payload = {
        description: v.description.trim(),
        amount: rupeesToPaise(v.amount),
        paidBy: v.paidBy,
        category: v.category,
        date: v.date || null,
        splitType: v.splitType,
      };
      if (v.splitType === 'equal') payload.participants = v.participants;
      else {
        payload.shares = group.members.map((m) => ({
          member: m._id,
          amount: String(v.shares[m._id]).trim() === '' ? 0 : rupeesToPaise(v.shares[m._id]),
        }));
      }
      return onSubmit(payload);
    },
  });
  const { values: v } = f;
  const amount = rupeesToPaise(v.amount) || 0;

  const toggleParticipant = (id) => {
    const next = v.participants.includes(id) ? v.participants.filter((p) => p !== id) : [...v.participants, id];
    // keep group order so the preview's extra-paisa assignment matches the server
    f.setField('participants', group.members.map((m) => m._id).filter((m) => next.includes(m)));
  };

  const preview = previewEqualSplit(amount, v.participants.length);
  const exactTotal = Object.values(v.shares).reduce((s, x) => s + (rupeesToPaise(x) || 0), 0);
  const remaining = amount - exactTotal;

  return (
    <form ref={f.formRef} className="form" onSubmit={f.handleSubmit} noValidate>
      <Alert>{f.formError}</Alert>
      <div className="form-grid">
        <Field label="Description" name="description" error={f.errors.description} required>
          <input {...f.bind('description')} placeholder="e.g. Dinner at the beach shack" maxLength={100} />
        </Field>
        <Field label="Amount (₹)" name="amount" error={f.errors.amount} required>
          <input {...f.bind('amount')} inputMode="decimal" placeholder="0.00" />
        </Field>
        <Field label="Paid by" name="paidBy" error={f.errors.paidBy}>
          <select {...f.bind('paidBy')}>
            {group.members.map((m) => <option key={m._id} value={m._id}>{m.isMe ? `${m.name} (you)` : m.name}</option>)}
          </select>
        </Field>
        <Field label="Date" name="date" error={f.errors.date}>
          <input {...f.bind('date')} type="date" />
        </Field>
      </div>

      <Field label="Category" name="category">
        <div className="chip-row">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" className={`chip chip--button ${v.category === c ? 'is-active' : ''}`} aria-pressed={v.category === c} onClick={() => f.setField('category', c)}>
              {CATEGORY_ICONS[c]} {capitalize(c)}
            </button>
          ))}
        </div>
      </Field>

      <fieldset className="split-box">
        <legend>Split</legend>
        <Tabs
          label="Split type"
          active={v.splitType}
          onChange={(t) => f.setField('splitType', t)}
          tabs={[{ value: 'equal', label: 'Equally' }, { value: 'exact', label: 'Exact amounts' }]}
        />
        {v.splitType === 'equal' ? (
          <ul className="split-list" aria-describedby={f.errors.participants ? 'participants-error' : undefined}>
            {group.members.map((m) => {
              const idx = v.participants.indexOf(m._id);
              return (
                <li key={m._id}>
                  <label className="checkbox">
                    <input type="checkbox" name="participants" checked={idx !== -1} onChange={() => toggleParticipant(m._id)} />
                    <span>{m.isMe ? `${m.name} (you)` : m.name}</span>
                  </label>
                  <span className="muted">{idx !== -1 && amount ? formatMoney(preview[idx]) : '—'}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="split-list">
            {group.members.map((m) => (
              <li key={m._id}>
                <label htmlFor={`share-${m._id}`}>{m.isMe ? `${m.name} (you)` : m.name}</label>
                <input
                  id={`share-${m._id}`}
                  name="shares"
                  className="share-input"
                  inputMode="decimal"
                  placeholder="0"
                  value={v.shares[m._id]}
                  onChange={(e) => f.setField('shares', { ...v.shares, [m._id]: e.target.value })}
                />
              </li>
            ))}
            <li className={`split-list__total ${remaining === 0 ? 'text-good' : 'text-warn'}`}>
              <span>{remaining === 0 ? 'Adds up' : remaining > 0 ? 'Left to assign' : 'Over by'}</span>
              <strong>{formatMoney(Math.abs(remaining))}</strong>
            </li>
          </ul>
        )}
        {(f.errors.participants || f.errors.shares) && (
          <p id="participants-error" className="field__error">{f.errors.participants || f.errors.shares}</p>
        )}
      </fieldset>

      <FormActions
        onCancel={onCancel}
        submitting={f.submitting}
        submitLabel={expense ? 'Save expense' : 'Add expense'}
        extra={expense && <button type="button" className="btn btn--danger-ghost" onClick={onDelete}>Delete</button>}
      />
    </form>
  );
}

