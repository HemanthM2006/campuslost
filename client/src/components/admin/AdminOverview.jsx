import { ClipboardCheck, FileSearch, Flag, PackageCheck, ShieldCheck } from 'lucide-react';
import styles from '../../pages/Admin.module.css';
import { formatDateTime, formatRelativeDays } from '../../utils/format.js';
import { TableSkeleton } from '../skeletons/TableSkeleton.jsx';
import { Button } from '../ui/Button.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { RefCode } from '../ui/RefCode.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';
import { formatAuditActionLabel } from './auditLabels.js';

export function AdminOverview({
  overview,
  onOpenReports,
  onOpenClaims,
  onOpenCustody,
  onOpenFlags,
  onOpenActivity,
  onReviewClaim,
}) {
  return (
    <div className={styles.stack}>
      {overview.error ? (
        <ErrorState message="Could not load dashboard metrics." onRetry={overview.reload} />
      ) : (
        <>
          <section aria-label="Portal summary" className={styles.metricsGrid}>
            <button
              type="button"
              onClick={() => onOpenReports('lost', 'active')}
              className={`${styles.metricCard} ${styles.metricLost}`}
            >
              <span className={styles.metricIcon} aria-hidden="true">
                <FileSearch size={18} />
              </span>
              <span className={styles.metricNum}>
                {overview.loading ? '...' : overview.data?.openLostItems ?? 0}
              </span>
              <span className={styles.metricLabel}>Open lost reports</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenReports('found', 'active')}
              className={`${styles.metricCard} ${styles.metricFound}`}
            >
              <span className={styles.metricIcon} aria-hidden="true">
                <PackageCheck size={18} />
              </span>
              <span className={styles.metricNum}>
                {overview.loading ? '...' : overview.data?.openFoundItems ?? 0}
              </span>
              <span className={styles.metricLabel}>Open found reports</span>
            </button>
            <button type="button" onClick={onOpenClaims} className={`${styles.metricCard} ${styles.metricClaims}`}>
              <span className={styles.metricIcon} aria-hidden="true">
                <ClipboardCheck size={18} />
              </span>
              <span className={styles.metricNum}>
                {overview.loading ? '...' : overview.data?.pendingClaims ?? 0}
              </span>
              <span className={styles.metricLabel}>Pending claims</span>
            </button>
            <button type="button" onClick={onOpenCustody} className={`${styles.metricCard} ${styles.metricDesk}`}>
              <span className={styles.metricIcon} aria-hidden="true">
                <ShieldCheck size={18} />
              </span>
              <span className={styles.metricNum}>
                {overview.loading ? '...' : overview.data?.deskHeldItems ?? 0}
              </span>
              <span className={styles.metricLabel}>Held at Security desk</span>
            </button>
            <button type="button" onClick={onOpenFlags} className={`${styles.metricCard} ${styles.metricFlags}`}>
              <span className={styles.metricIcon} aria-hidden="true">
                <Flag size={18} />
              </span>
              <span className={styles.metricNum}>
                {overview.loading ? '...' : overview.data?.flaggedReports ?? 0}
              </span>
              <span className={styles.metricLabel}>Flagged reports</span>
            </button>
          </section>

          <div className={styles.dashGrid}>
            <section aria-label="Needs attention" className={styles.card}>
              <div className={styles.cardHead}>
                <div>
                  <h2 className={styles.cardTitle}>Needs attention</h2>
                  <p className={styles.cardSubhead}>
                    Pending claims, open flags, and desk items held over 7 days (oldest first).
                  </p>
                </div>
              </div>

              {overview.loading ? (
                <TableSkeleton rows={4} />
              ) : (overview.data?.needsAttention || []).length === 0 ? (
                <p className={styles.emptyInline}>
                  No pending claims, flags, or overdue desk items.
                </p>
              ) : (
                <ul className={styles.attentionList}>
                  {overview.data.needsAttention.map((entry) => (
                    <li key={`${entry.kind}-${entry.id}`} className={styles.attentionRow}>
                      <div className={styles.attentionMain}>
                        <div className={styles.attentionTop}>
                          <StatusLabel
                            status={
                              entry.kind === 'claim'
                                ? 'claim-pending'
                                : entry.kind === 'desk-aging'
                                ? 'pending'
                                : 'rejected'
                            }
                            label={
                              entry.kind === 'claim'
                                ? 'Pending claim'
                                : entry.kind === 'desk-aging'
                                ? 'Desk > 7d'
                                : 'Open flag'
                            }
                          />
                          {entry.refCode && <RefCode code={entry.refCode} />}
                          <span className={styles.attentionDate}>
                            {formatRelativeDays(entry.createdAt)}
                          </span>
                        </div>
                        <div className={styles.attentionTitle}>{entry.title}</div>
                        <div className={styles.attentionDetail}>
                          {entry.detail} · By {entry.actorName}
                        </div>
                      </div>

                      <div className={styles.attentionAction}>
                        {entry.kind === 'claim' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => onReviewClaim(entry.id)}
                          >
                            Review
                          </Button>
                        ) : entry.kind === 'desk-aging' ? (
                          <Button size="sm" variant="secondary" onClick={onOpenCustody}>
                            Open desk
                          </Button>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={onOpenFlags}>
                            Inspect
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-label="Recent admin activity" className={styles.card}>
              <div className={styles.cardHead}>
                <div>
                  <h2 className={styles.cardTitle}>Recent activity</h2>
                  <p className={styles.cardSubhead}>Last 10 admin actions.</p>
                </div>
                <Button size="sm" variant="ghost" onClick={onOpenActivity}>
                  View full log
                </Button>
              </div>

              {overview.loading ? (
                <TableSkeleton rows={4} />
              ) : (overview.data?.recentActivity || []).length === 0 ? (
                <p className={styles.emptyInline}>No admin actions logged yet.</p>
              ) : (
                <ul className={styles.attentionList}>
                  {overview.data.recentActivity.map((log) => (
                    <li key={log._id} className={styles.activityRow}>
                      <div className={styles.activityMain}>
                        <span className={styles.activityAction}>
                          {formatAuditActionLabel(log.action)}
                        </span>
                        <span className={styles.activityTarget}>
                          {log.targetLabel || log.targetType}
                        </span>
                      </div>
                      <div className={styles.activityMeta}>
                        <span>{log.actor?.name || 'Admin'}</span>
                        <span>·</span>
                        <span>{formatDateTime(log.createdAt)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
