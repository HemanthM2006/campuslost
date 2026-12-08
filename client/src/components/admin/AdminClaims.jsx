import styles from '../../pages/Admin.module.css';
import { formatDate } from '../../utils/format.js';
import { TableSkeleton } from '../skeletons/TableSkeleton.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Pagination } from '../ui/Pagination.jsx';
import { RefCode } from '../ui/RefCode.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';

const CLAIM_TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'completed', label: 'Completed' },
];

export function AdminClaims({
  claims,
  claimTab,
  onTabChange,
  claimCounts,
  pagedClaims,
  filteredCount,
  page,
  pages,
  onPageChange,
  onReviewClaim,
  onBackToDashboard,
}) {
  return (
    <section aria-label="Claims queue" className={styles.card}>
      <div role="tablist" aria-label="Claim statuses" className={styles.tabsRow}>
        {CLAIM_TABS.map((t) => {
          const selected = claimTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onTabChange(t.id)}
              className={`${styles.tabBtn} ${selected ? styles.tabBtnActive : ''}`}
            >
              <span>{t.label}</span>
              <span className={styles.tabCount}>{claimCounts[t.id] || 0}</span>
            </button>
          );
        })}
      </div>

      {claims.loading ? (
        <TableSkeleton rows={5} />
      ) : claims.error ? (
        <ErrorState message="Could not load claims." onRetry={claims.reload} />
      ) : filteredCount === 0 ? (
        <EmptyState
          embedded
          message={`No ${claimTab} claims right now.`}
          onAction={onBackToDashboard}
          actionLabel="Back to dashboard"
        />
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Ref</th>
                  <th scope="col">Item</th>
                  <th scope="col">Claimant</th>
                  <th scope="col">Custody</th>
                  <th scope="col">Status</th>
                  <th scope="col">Submitted</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {pagedClaims.map((claim) => {
                  const atDesk = Boolean(
                    claim.item?.isSensitive || claim.item?.heldAt === 'at-desk'
                  );
                  return (
                    <tr
                      key={claim._id}
                      onClick={() => onReviewClaim(claim._id)}
                      className={styles.clickableRow}
                    >
                      <td>
                        <RefCode code={claim.item?.refCode} />
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onReviewClaim(claim._id);
                          }}
                          className={styles.rowTitleBtn}
                        >
                          {claim.item?.title || 'Found item'}
                        </button>
                      </td>
                      <td>
                        <div className={styles.cellStack}>
                          <span>{claim.claimant?.name || 'User'}</span>
                          {claim.claimant?.usn && (
                            <span className={styles.subMono}>{claim.claimant.usn}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        {atDesk ? (
                          <StatusLabel status="claim-pending" label="Security desk" />
                        ) : (
                          <span className="muted">With finder</span>
                        )}
                      </td>
                      <td>
                        <StatusLabel status={claim.status} />
                      </td>
                      <td className={styles.dateCell}>{formatDate(claim.createdAt)}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          variant={claim.status === 'pending' ? 'primary' : 'secondary'}
                          onClick={() => onReviewClaim(claim._id)}
                        >
                          {claim.status === 'pending' ? 'Compare & decide' : 'Inspect'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPageChange={onPageChange} />
        </>
      )}
    </section>
  );
}
