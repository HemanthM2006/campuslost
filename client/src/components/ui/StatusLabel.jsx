import { formatStatusLabel } from '../../utils/format.js';
import styles from './StatusLabel.module.css';

const TYPE_STATUSES = new Set(['lost', 'found']);

const TONE_MAP = {
  lost: 'lost',
  rejected: 'lost',
  found: 'found',
  open: 'found',
  approved: 'found',
  completed: 'found',
  matched: 'matched',
  'claim-pending': 'pending',
  pending: 'pending',
  returned: 'returned',
  closed: 'returned',
  expired: 'returned',
  withdrawn: 'returned',
};

export function StatusLabel({ status, label, variant = 'soft' }) {
  const tone = TONE_MAP[status] || 'returned';
  const text = label || formatStatusLabel(status);

  if (TYPE_STATUSES.has(status) && !label) {
    const toneClass =
      variant === 'solid' ? styles[`pill_${tone}_solid`] : styles[`pill_${tone}`];
    return <span className={`${styles.pill} ${toneClass}`}>{text}</span>;
  }

  return (
    <span className={`${styles.dotStatus} ${styles[tone]}`}>
      <span className={styles.dot} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
