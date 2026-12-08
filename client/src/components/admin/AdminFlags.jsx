import { Link } from 'react-router-dom';
import styles from '../../pages/Admin.module.css';
import { formatDate } from '../../utils/format.js';
import { TableSkeleton } from '../skeletons/TableSkeleton.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Pagination } from '../ui/Pagination.jsx';
import { RefCode } from '../ui/RefCode.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';

export function AdminFlags({
  flags,
  allCount,
  pagedFlags,
  page,
  pages,
  onPageChange,
  onBackToDashboard,
  onResolveFlag,
  onHideFlagItem,
}) {
  return (
    <section aria-label="Flagged items" className={styles.card}>
      {flags.loading ? (
        <TableSkeleton rows={4} />
      ) : flags.error ? (
        <ErrorState message="Could not load flagged items." onRetry={flags.reload} />
      ) : allCount === 0 ? (
        <EmptyState
          embedded
          message="No reports have been flagged."
          onAction={onBackToDashboard}
          actionLabel="Back to dashboard"
        />
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Note</th>
                  <th scope="col">Reported by</th>
                  <th scope="col">Status</th>
                  <th scope="col">Date</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedFlags.map((flag) => (
                  <tr key={flag._id}>
                    <td>
                      {flag.item ? (
                        <div className={styles.itemTitleCell}>
                          <Link to={`/items/${flag.item._id}`} className={styles.rowLink}>
                            <RefCode code={flag.item.refCode} />
                          </Link>
                          <span>{flag.item.title}</span>
                        </div>
                      ) : (
                        'Removed item'
                      )}
                    </td>
                    <td>{flag.reason}</td>
                    <td>{flag.note || 'None'}</td>
                    <td>{flag.reportedBy?.name || 'User'}</td>
                    <td>
                      <StatusLabel
                        status={flag.resolved ? 'returned' : 'pending'}
                        label={flag.resolved ? 'Resolved' : 'Open'}
                      />
                    </td>
                    <td className={styles.dateCell}>{formatDate(flag.createdAt)}</td>
                    <td>
                      <div className={styles.rowActions}>
                        <Button
                          size="sm"
                          variant={flag.resolved ? 'ghost' : 'primary'}
                          onClick={() => onResolveFlag(flag)}
                        >
                          {flag.resolved ? 'Reopen' : 'Resolve'}
                        </Button>
                        {flag.item && !flag.item.isHidden && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => onHideFlagItem(flag)}
                          >
                            Hide report
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPageChange={onPageChange} />
        </>
      )}
    </section>
  );
}
