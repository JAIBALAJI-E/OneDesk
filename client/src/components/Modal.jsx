import { useEffect, useRef } from 'react';

/**
 * Accessible modal dialog: closes on Escape and backdrop click,
 * moves focus inside on open and restores it on close.
 */
export default function Modal({ title, onClose, children, size = 'md' }) {
  const dialogRef = useRef(null);
  // Keep the latest onClose in a ref so the mount effect below runs once.
  // Depending on onClose directly would re-run it on every parent render
  // (inline callbacks change identity) and steal focus while the user types.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const firstField = dialogRef.current?.querySelector(
      '.modal__body input, .modal__body select, .modal__body textarea, .modal__body button'
    );
    firstField?.focus();

    const onKey = (e) => e.key === 'Escape' && onCloseRef.current();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previouslyFocused?.focus?.();
    };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        className={`modal modal--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <header className="modal__header">
          <h2 id="modal-title">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </header>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', busy, onConfirm, onCancel, tone = 'danger' }) {
  return (
    <Modal title={title} onClose={onCancel} size="sm">
      <p className="confirm__message">{message}</p>
      <div className="form-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className={`btn btn--${tone}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
