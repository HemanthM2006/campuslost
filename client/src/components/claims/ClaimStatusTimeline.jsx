import { formatDateTime } from '../../utils/format.js';
import styles from './ClaimStatusTimeline.module.css';

export function ClaimStatusTimeline({ claim }) {
  if (!claim) return null;

  const entries = [
    {
      label: 'Claim submitted',
      date: claim.createdAt,
      detail: claim.claimant?.name ? `by ${claim.claimant.name}` : '',
    },
  ];

  if (claim.status === 'approved' || claim.status === 'completed') {
    entries.push({
      label: 'Claim approved',
      date: claim.decidedAt || claim.updatedAt,
      detail: [claim.reviewedBy?.name ? `by ${claim.reviewedBy.name}` : '', claim.reviewNote || '']
        .filter(Boolean)
        .join(' · '),
    });
  }

  if (claim.status === 'rejected') {
    entries.push({
      label: 'Claim rejected',
      date: claim.decidedAt || claim.updatedAt,
      detail: claim.reviewNote || '',
    });
  }

  if (claim.status === 'completed') {
    entries.push({
      label: 'Item marked returned',
      date: claim.updatedAt,
      detail: '',
    });
  }

  if (claim.status === 'withdrawn') {
    entries.push({
      label: 'Claim withdrawn',
      date: claim.updatedAt,
      detail: '',
    });
  }

  return (
    <ol className={styles.list}>
      {entries.map((entry, idx) => (
        <li key={idx} className={styles.item}>
          <span className={styles.date}>{formatDateTime(entry.date)}</span>
          <span className={styles.label}>{entry.label}</span>
          {entry.detail && <span className={styles.detail}>{entry.detail}</span>}
        </li>
      ))}
    </ol>
  );
}
