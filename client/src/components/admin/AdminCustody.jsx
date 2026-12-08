import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import styles from '../../pages/Admin.module.css';
import { formatDate } from '../../utils/format.js';
import { TableSkeleton } from '../skeletons/TableSkeleton.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Pagination } from '../ui/Pagination.jsx';
import { RefCode } from '../ui/RefCode.jsx';
import { Select } from '../ui/Select.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';

const DAY_MS = 24 * 60 * 60 * 1000;

function getItemAgeDays(item) {
  const createdTs = item.createdAt ? new Date(item.createdAt).getTime() : Date.now();
  const dateTs = item.date ? new Date(item.date).getTime() : createdTs;
  const oldest = Math.min(createdTs, dateTs);
  return Math.max(0, Math.floor((Date.now() - oldest) / DAY_MS));
}

export function AdminCustody({
  custodyItems,
  custodyFilter,
  onFilterChange,
  page,
  onPageChange,
  onOpenWalkIn,
  onHandoverItem,
  formatLocation,
}) {
  return (
    <section aria-label="Security desk custody" className={styles.card}>
      <div className={styles.filterBar}>
        <Select
          label="Custody view"
          value={custodyFilter}
          onChange={(e) => onFilterChange(e.target.value)}
        >
          <option value="active">Currently at Security desk</option>
          <option value="returned">Handed over / returned</option>
          <option value="all">All desk records</option>
        </Select>
      </div>

      {custodyItems.loading ? (
        <TableSkeleton rows={5} />
      ) : custodyItems.error ? (
        <ErrorState
          message="Could not load Security desk items."
          onRetry={custodyItems.reload}
        />
      ) : (custodyItems.data?.items || []).length === 0 ? (
        <EmptyState
          embedded
          message="No items held at the Security desk for this view."
          onAction={onOpenWalkIn}
          actionLabel="Log walk-in item"
        />
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Ref</th>
                  <th scope="col">Item</th>
                  <th scope="col">Location</th>
                  <th scope="col">Found / Age</th>
                  <th scope="col">Status</th>
                  <th scope="col">Handover</th>
                </tr>
              </thead>
              <tbody>
                {custodyItems.data.items.map((item) => {
                  const ageDays = getItemAgeDays(item);
                  const isOverdue = item.status !== 'returned' && ageDays > 7;
                  return (
                    <tr
                      key={item._id}
                      className={isOverdue ? styles.agingRow : undefined}
                    >
                      <td>
                        <RefCode code={item.refCode} />
                      </td>
                      <td>
                        <div className={styles.itemTitleCell}>
                          {item.isSensitive && (
                            <Lock size={14} strokeWidth={1.75} aria-label="Sensitive item" />
                          )}
                          <Link to={`/items/${item._id}`} className={styles.rowLink}>
                            {item.title}
                          </Link>
                          {isOverdue && (
                            <span className={styles.agingBadge}>{ageDays}d at desk</span>
                          )}
                        </div>
                      </td>
                      <td>{formatLocation(item)}</td>
                      <td className={styles.dateCell}>{formatDate(item.date)}</td>
                      <td>
                        <StatusLabel status={item.status} />
                      </td>
                      <td>
                        {item.status !== 'returned' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => onHandoverItem(item)}
                          >
                            Mark handed over
                          </Button>
                        ) : item.handover?.collectorUsn ? (
                          <div className={styles.cellStack}>
                            <span className={styles.subMono}>
                              USN {item.handover.collectorUsn}
                            </span>
                            <span className={styles.mutedText}>
                              By {item.handover.handedOverBy?.name || 'Admin'} ·{' '}
                              {formatDate(item.handover.handedOverAt)}
                            </span>
                          </div>
                        ) : (
                          <span className="muted">Handed over</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            pages={custodyItems.data?.pages || 1}
            onPageChange={onPageChange}
          />
        </>
      )}
    </section>
  );
}
