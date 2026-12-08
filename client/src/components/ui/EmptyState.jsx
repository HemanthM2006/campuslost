import { Inbox } from 'lucide-react';
import { Button } from './Button.jsx';
import styles from './EmptyState.module.css';

export function EmptyState({
  message,
  linkTo,
  linkLabel,
  onAction,
  actionLabel,
  icon: IconComponent = Inbox,
  embedded = false,
}) {
  return (
    <div className={embedded ? styles.embedded : styles.box}>
      <div className={styles.iconTile} aria-hidden="true">
        <IconComponent size={22} strokeWidth={1.75} />
      </div>
      <p className={styles.message}>{message}</p>
      {linkTo && linkLabel ? (
        <Button to={linkTo} variant="primary" size="sm">
          {linkLabel}
        </Button>
      ) : onAction && actionLabel ? (
        <Button type="button" variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
