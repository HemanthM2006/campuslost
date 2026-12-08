import { useEffect, useId, useRef } from 'react';
import { Button } from './Button.jsx';
import styles from './ConfirmDialog.module.css';

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  confirmVariant = 'primary',
  busy = false,
  onConfirm,
  onCancel,
  children,
}) {
  const dialogRef = useRef(null);
  const headingId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  function handleCancel(e) {
    e.preventDefault();
    if (!busy) onCancel();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={handleCancel}
      className={styles.dialog}
    >
      <div className={styles.inner}>
        <h2 id={headingId} className={styles.title}>
          {title}
        </h2>
        <p className={styles.message}>{message}</p>
        {children}
        <div className={styles.actions}>
          <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? 'Working...' : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
