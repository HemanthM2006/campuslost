import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  Eye,
  EyeOff,
  FileText,
  Search,
  X,
} from 'lucide-react';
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
import { AdminMenu } from './AdminMenu.jsx';

function SortIcon({ column, sortBy, sortDir }) {
  if (sortBy !== column) {
    return <ArrowUpDown size={13} strokeWidth={1.75} aria-hidden="true" />;
  }
  return sortDir === 'asc' ? (
    <ArrowUp size={13} strokeWidth={2} aria-hidden="true" />
  ) : (
    <ArrowDown size={13} strokeWidth={2} aria-hidden="true" />
  );
}

export function AdminItems({
  items,
  categories,
  indoorZones,
  outdoorZones,
  todayMax,
  formatLocation,
  search,
  onSearchChange,
  typeFilter,
  onTypeChange,
  statusFilter,
  onStatusChange,
  categoryFilter,
  onCategoryChange,
  zoneFilter,
  onZoneChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  reporterFilter,
  onClearReporter,
  hasFilters,
  onResetFilters,
  sortBy,
  sortDir,
  onToggleSort,
  selectedIds,
  allVisibleSelected,
  onToggleSelectAll,
  onToggleSelectRow,
  onClearSelection,
  onBulkClose,
  onBulkHide,
  onInspectItem,
  onMarkReturned,
  onCloseItem,
  onToggleHidden,
  page,
  onPageChange,
}) {
  const visibleReportList = items.data?.items || [];

  return (
    <section aria-label="Reports management" className={styles.card}>
      <div className={styles.reportsToolbar}>
        <div className={styles.searchWrap}>
          <label htmlFor="admin-report-search" className={styles.filterLabel}>
            Search
          </label>
          <div className={styles.searchInputBox}>
            <Search
              size={17}
              strokeWidth={1.75}
              className={styles.searchIcon}
              aria-hidden="true"
            />
            <input
              id="admin-report-search"
              type="search"
              placeholder="Ref code, title, brand, or color"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className={styles.searchInput}
            />
          </div>
        </div>

        <Select
          label="Type"
          value={typeFilter}
          onChange={(e) => onTypeChange(e.target.value)}
        >
          <option value="">All types</option>
          <option value="lost">Lost</option>
          <option value="found">Found</option>
        </Select>

        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="active">All active</option>
          <option value="open">Open</option>
          <option value="matched">Matched</option>
          <option value="claim-pending">Claim pending</option>
          <option value="returned">Returned</option>
          <option value="closed">Closed</option>
          <option value="expired">Expired</option>
        </Select>

        <Select
          label="Category"
          value={categoryFilter}
          onChange={(e) => onCategoryChange(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>

        <Select
          label="Location"
          value={zoneFilter}
          onChange={(e) => onZoneChange(e.target.value)}
        >
          <option value="">All locations</option>
          <optgroup label="Indoor buildings">
            {indoorZones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Gates & grounds">
            {outdoorZones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label}
              </option>
            ))}
          </optgroup>
        </Select>

        <div className={styles.dateRangeCell}>
          <label htmlFor="admin-report-from" className={styles.filterLabel}>
            From
          </label>
          <input
            id="admin-report-from"
            type="date"
            max={dateTo || todayMax}
            value={dateFrom}
            onChange={(e) => onDateFromChange(e.target.value)}
            className={styles.compactInput}
          />
        </div>

        <div className={styles.dateRangeCell}>
          <label htmlFor="admin-report-to" className={styles.filterLabel}>
            To
          </label>
          <input
            id="admin-report-to"
            type="date"
            min={dateFrom || undefined}
            max={todayMax}
            value={dateTo}
            onChange={(e) => onDateToChange(e.target.value)}
            className={styles.compactInput}
          />
        </div>

        {hasFilters && (
          <div className={styles.resetCell}>
            <Button size="sm" variant="ghost" onClick={onResetFilters}>
              Reset
            </Button>
          </div>
        )}
      </div>

      {reporterFilter && (
        <div className={styles.chipRow}>
          <span className={styles.filterChip}>
            <span>Reporter: {reporterFilter.name}</span>
            <button
              type="button"
              aria-label="Clear reporter filter"
              onClick={onClearReporter}
              className={styles.chipClose}
            >
              <X size={13} strokeWidth={2} aria-hidden="true" />
            </button>
          </span>
        </div>
      )}

      {selectedIds.length > 0 && (
        <div role="region" aria-label="Bulk report actions" className={styles.bulkBar}>
          <span className={styles.bulkCount}>{selectedIds.length} selected</span>
          <div className={styles.bulkActions}>
            <Button size="sm" variant="danger" onClick={onBulkClose}>
              Close
            </Button>
            <Button size="sm" variant="secondary" onClick={onBulkHide}>
              Hide
            </Button>
            <Button size="sm" variant="ghost" onClick={onClearSelection}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {items.loading ? (
        <TableSkeleton rows={6} />
      ) : items.error ? (
        <ErrorState message="Could not load reports." onRetry={items.reload} />
      ) : visibleReportList.length === 0 ? (
        <EmptyState
          embedded
          message="No reports match your search or filters."
          onAction={onResetFilters}
          actionLabel="Reset filters"
        />
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col" className={styles.checkCol}>
                    <input
                      type="checkbox"
                      aria-label="Select all visible reports"
                      checked={allVisibleSelected}
                      onChange={onToggleSelectAll}
                    />
                  </th>
                  <th scope="col">
                    <button
                      type="button"
                      onClick={() => onToggleSort('refCode')}
                      className={styles.sortBtn}
                    >
                      <span>Ref</span>
                      <SortIcon column="refCode" sortBy={sortBy} sortDir={sortDir} />
                    </button>
                  </th>
                  <th scope="col">
                    <button
                      type="button"
                      onClick={() => onToggleSort('title')}
                      className={styles.sortBtn}
                    >
                      <span>Report</span>
                      <SortIcon column="title" sortBy={sortBy} sortDir={sortDir} />
                    </button>
                  </th>
                  <th scope="col">
                    <button
                      type="button"
                      onClick={() => onToggleSort('zone')}
                      className={styles.sortBtn}
                    >
                      <span>Location</span>
                      <SortIcon column="zone" sortBy={sortBy} sortDir={sortDir} />
                    </button>
                  </th>
                  <th scope="col">
                    <button
                      type="button"
                      onClick={() => onToggleSort('date')}
                      className={styles.sortBtn}
                    >
                      <span>Date</span>
                      <SortIcon column="date" sortBy={sortBy} sortDir={sortDir} />
                    </button>
                  </th>
                  <th scope="col">
                    <button
                      type="button"
                      onClick={() => onToggleSort('status')}
                      className={styles.sortBtn}
                    >
                      <span>Status</span>
                      <SortIcon column="status" sortBy={sortBy} sortDir={sortDir} />
                    </button>
                  </th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleReportList.map((item) => {
                  const isChecked = selectedIds.includes(item._id);
                  const isActiveStatus = ['open', 'matched', 'claim-pending'].includes(
                    item.status
                  );
                  return (
                    <tr
                      key={item._id}
                      onClick={() => onInspectItem(item._id)}
                      className={`${styles.clickableRow} ${
                        isChecked ? styles.selectedRow : ''
                      }`}
                    >
                      <td className={styles.checkCol} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.refCode}`}
                          checked={isChecked}
                          onChange={() => onToggleSelectRow(item._id)}
                        />
                      </td>
                      <td>
                        <RefCode code={item.refCode} />
                      </td>
                      <td>
                        <div className={styles.itemTitleCell}>
                          <StatusLabel status={item.type} />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectItem(item._id);
                            }}
                            className={styles.rowTitleBtn}
                          >
                            {item.title}
                          </button>
                          {item.isHidden && <span className={styles.hiddenBadge}>Hidden</span>}
                        </div>
                      </td>
                      <td>{formatLocation(item)}</td>
                      <td className={styles.dateCell}>{formatDate(item.date)}</td>
                      <td>
                        <StatusLabel status={item.status} />
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className={styles.rowActions}>
                          {isActiveStatus ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => onMarkReturned(item)}
                            >
                              Mark returned
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => onInspectItem(item._id)}
                            >
                              Inspect
                            </Button>
                          )}

                          <AdminMenu
                            label={`More actions for ${item.refCode}`}
                            items={[
                              {
                                id: 'inspect',
                                label: 'Inspect details',
                                icon: FileText,
                                onClick: () => onInspectItem(item._id),
                              },
                              ...(item.status !== 'closed' && item.status !== 'returned'
                                ? [
                                    {
                                      id: 'close',
                                      label: 'Close report',
                                      icon: Ban,
                                      tone: 'danger',
                                      onClick: () => onCloseItem(item),
                                    },
                                  ]
                                : []),
                              {
                                id: 'hide',
                                label: item.isHidden ? 'Unhide report' : 'Hide report',
                                icon: item.isHidden ? Eye : EyeOff,
                                tone: item.isHidden ? 'default' : 'danger',
                                onClick: () => onToggleHidden(item),
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            pages={items.data?.pages || 1}
            onPageChange={onPageChange}
          />
        </>
      )}
    </section>
  );
}
