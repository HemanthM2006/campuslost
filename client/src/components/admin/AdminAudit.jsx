import styles from '../../pages/Admin.module.css';
import { formatDateTime } from '../../utils/format.js';
import { TableSkeleton } from '../skeletons/TableSkeleton.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Pagination } from '../ui/Pagination.jsx';
import { Select } from '../ui/Select.jsx';
import { TextField } from '../ui/TextField.jsx';
import { formatAuditActionLabel, formatAuditMetaDetail } from './auditLabels.js';

export function AdminAudit({
  auditLogs,
  actionFilter,
  search,
  onActionFilterChange,
  onSearchChange,
  onResetFilters,
  page,
  onPageChange,
}) {
  return (
    <section aria-label="Admin activity log" className={styles.card}>
      <div className={styles.usersFilterBar}>
        <TextField
          label="Search activity"
          type="search"
          placeholder="Admin, ref code, title, or USN"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />

        <Select
          label="Action type"
          value={actionFilter}
          onChange={(e) => onActionFilterChange(e.target.value)}
        >
          <option value="">All actions</option>
          <option value="claim.approve">Claim approvals</option>
          <option value="claim.reject">Claim rejections</option>
          <option value="item.handover">Desk handovers</option>
          <option value="item.walkin">Walk-in items</option>
          <option value="item.hide">Reports hidden</option>
          <option value="item.close">Reports closed</option>
          <option value="user.">User actions</option>
          <option value="system.purgeClosed">Data purges</option>
        </Select>
      </div>

      {auditLogs.loading ? (
        <TableSkeleton rows={6} />
      ) : auditLogs.error ? (
        <ErrorState message="Could not load activity log." onRetry={auditLogs.reload} />
      ) : (auditLogs.data?.logs || []).length === 0 ? (
        actionFilter || (search || '').trim() ? (
          <EmptyState
            embedded
            message="No admin activity matches this filter."
            onAction={onResetFilters}
            actionLabel="Reset filter"
          />
        ) : (
          <EmptyState
            embedded
            message="No admin actions logged yet. Claim decisions, desk handovers, walk-in items, and account changes will appear here."
          />
        )
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Admin</th>
                  <th scope="col">Action</th>
                  <th scope="col">Target</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.data.logs.map((log) => (
                  <tr key={log._id}>
                    <td className={styles.dateCell}>{formatDateTime(log.createdAt)}</td>
                    <td>{log.actor?.name || 'Admin'}</td>
                    <td>
                      <strong>{formatAuditActionLabel(log.action)}</strong>
                    </td>
                    <td>{log.targetLabel || log.targetType}</td>
                    <td className={styles.mutedText}>{formatAuditMetaDetail(log) || 'None'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            pages={auditLogs.data?.pages || 1}
            onPageChange={onPageChange}
          />
        </>
      )}
    </section>
  );
}
