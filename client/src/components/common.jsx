/** Small presentational building blocks shared by every page. */

export function Spinner({ label = 'Loading…', inline = false }) {
  return (
    <div className={inline ? 'spinner-inline' : 'spinner-wrap'} role="status">
      <span className="spinner" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function Alert({ children, type = 'error', onRetry }) {
  if (!children) return null;
  return (
    <div className={`alert alert--${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      {onRetry && (
        <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }) {
  return (
    <div className="empty">
      {icon && <div className="empty__icon" aria-hidden="true">{icon}</div>}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page__header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="header-actions">{actions}</div>}
    </div>
  );
}

/**
 * Label + control + error/hint. Pass the control as a child; when it was created
 * with useForm's bind(), the id/aria attributes already match `name`.
 */
export function Field({ label, name, error, hint, required, children, className = '' }) {
  return (
    <div className={`field ${error ? 'field--invalid' : ''} ${className}`}>
      {label && (
        <label htmlFor={name}>
          {label}
          {required && <span className="field__req" aria-hidden="true"> *</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${name}-error`} className="field__error">{error}</p>
      ) : (
        hint && <p className="field__hint">{hint}</p>
      )}
    </div>
  );
}

export function Checkbox({ label, hint, ...props }) {
  return (
    <label className="checkbox" htmlFor={props.id}>
      <input {...props} />
      <span>
        {label}
        {hint && <small className="muted"> {hint}</small>}
      </span>
    </label>
  );
}

export function FormActions({ onCancel, submitting, submitLabel = 'Save', extra }) {
  return (
    <div className="form-actions">
      {extra}
      <span className="spacer" />
      {onCancel && (
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
      )}
      <button type="submit" className="btn btn--primary" disabled={submitting}>
        {submitting ? 'Saving…' : submitLabel}
      </button>
    </div>
  );
}

export function Tabs({ tabs, active, onChange, label }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={active === t.value}
          className={`tab ${active === t.value ? 'is-active' : ''}`}
          onClick={() => onChange(t.value)}
        >
          {t.label}
          {t.count !== undefined && <span className="tab__count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Chip({ children, active, onClick, color }) {
  const style = color ? { '--chip': color } : undefined;
  if (!onClick) return <span className="chip" style={style}>{children}</span>;
  return (
    <button type="button" className={`chip chip--button ${active ? 'is-active' : ''}`} onClick={onClick} aria-pressed={active} style={style}>
      {children}
    </button>
  );
}
