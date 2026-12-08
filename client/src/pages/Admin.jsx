import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  bulkUpdateAdminItems,
  getAdminAudit,
  getAdminClaims,
  getAdminFlags,
  getAdminItems,
  getAdminOverview,
  getAdminUsers,
  getPurgePreview,
  purgeAdminClosedData,
  toggleAdminItemHidden,
  updateAdminFlag,
  updateAdminItemStatus,
  updateAdminUser,
} from '../api/admin.js';
import { AdminMenu } from '../components/admin/AdminMenu.jsx';
import { formatAuditActionLabel, formatAuditMetaDetail } from '../components/admin/auditLabels.js';
import { ClaimReviewModal } from '../components/admin/ClaimReviewModal.jsx';
import { HandoverDialog, PurgeDialog, WalkInDialog } from '../components/admin/DeskDialogs.jsx';
import { ReportDrawer } from '../components/admin/ReportDrawer.jsx';
import { ADMIN_SECTIONS, AdminPortalLayout } from '../components/layout/AdminPortalLayout.jsx';
import { TableSkeleton } from '../components/skeletons/TableSkeleton.jsx';
import { Button } from '../components/ui/Button.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { Pagination } from '../components/ui/Pagination.jsx';
import { RefCode } from '../components/ui/RefCode.jsx';
import { Select } from '../components/ui/Select.jsx';
import { StatusLabel } from '../components/ui/StatusLabel.jsx';
import { TextField } from '../components/ui/TextField.jsx';
import { useMeta } from '../context/MetaContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDate, formatDateTime, formatRelativeDays, todayInputMax } from '../utils/format.js';
import styles from './Admin.module.css';

const VALID_SECTIONS = new Set(ADMIN_SECTIONS.map((s) => s.id));
const PAGE_SIZE = 12;
const DAY_MS = 24 * 60 * 60 * 1000;

const SECTION_META = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Live overview of reports, pending claims, Security desk items, and recent actions.',
  },
  reports: {
    title: 'Reports',
    subtitle: 'Filter, sort, inspect, or bulk-manage all campus lost and found listings.',
  },
  claims: {
    title: 'Claims',
    subtitle: 'Compare claimant answers with hidden verification details and record decisions.',
  },
  custody: {
    title: 'Security desk',
    subtitle: 'Log walk-in items held at Admin building and record college ID verified handovers.',
  },
  flags: {
    title: 'Flagged items',
    subtitle: 'Review community flags and hide or resolve reported listings.',
  },
  users: {
    title: 'Users',
    subtitle: 'Manage student, staff, and admin accounts across CampusLost.',
  },
  activity: {
    title: 'Activity log',
    subtitle: 'Chronological record of all admin actions across claims, items, users, and purges.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Security desk hours and annual closed-data retention cleanup.',
  },
};

const CLAIM_TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'completed', label: 'Completed' },
];

function getItemAgeDays(item) {
  const createdTs = item.createdAt ? new Date(item.createdAt).getTime() : Date.now();
  const dateTs = item.date ? new Date(item.date).getTime() : createdTs;
  const oldest = Math.min(createdTs, dateTs);
  return Math.max(0, Math.floor((Date.now() - oldest) / DAY_MS));
}

export function Admin() {
  useDocumentTitle('Admin portal');
  const { categories, zones, desk, formatLocation } = useMeta();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') || 'dashboard';
  const activeSection = VALID_SECTIONS.has(rawTab) ? rawTab : 'dashboard';

  // Reports state
  const [reportSearch, setReportSearch] = useState('');
  const debouncedReportSearch = useDebounce(reportSearch, 250);
  const [reportTypeFilter, setReportTypeFilter] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState('');
  const [reportCategoryFilter, setReportCategoryFilter] = useState('');
  const [reportZoneFilter, setReportZoneFilter] = useState('');
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');
  const [reportReporterFilter, setReportReporterFilter] = useState(null); // { id, name }
  const [reportSortBy, setReportSortBy] = useState('createdAt');
  const [reportSortDir, setReportSortDir] = useState('desc');
  const [reportsPage, setReportsPage] = useState(1);
  const [selectedReportIds, setSelectedReportIds] = useState([]);
  const [drawerItemId, setDrawerItemId] = useState('');

  // Claims state
  const [claimTab, setClaimTab] = useState('pending');
  const [claimsPage, setClaimsPage] = useState(1);
  const [reviewClaimId, setReviewClaimId] = useState('');

  // Custody state
  const [custodyFilter, setCustodyFilter] = useState('active');
  const [custodyPage, setCustodyPage] = useState(1);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [handoverItem, setHandoverItem] = useState(null);

  // Flags state
  const [flagsPage, setFlagsPage] = useState(1);

  // Users state
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [usersPage, setUsersPage] = useState(1);

  // Activity log state
  const [auditActionFilter, setAuditActionFilter] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const debouncedAuditSearch = useDebounce(auditSearch, 250);
  const [auditPage, setAuditPage] = useState(1);

  // Settings purge dialog
  const [purgeOpen, setPurgeOpen] = useState(false);

  // Feedback & ConfirmDialog
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [confirmState, setConfirmState] = useState({ open: false });
  const [busy, setBusy] = useState(false);

  const overview = useAsync(getAdminOverview, []);
  const items = useAsync(
    () =>
      getAdminItems({
        q: debouncedReportSearch.trim(),
        type: reportTypeFilter,
        status: reportStatusFilter,
        category: reportCategoryFilter,
        zone: reportZoneFilter,
        from: reportFrom,
        to: reportTo,
        reporter: reportReporterFilter?.id || '',
        sortBy: reportSortBy,
        sortDir: reportSortDir,
        page: reportsPage,
        limit: PAGE_SIZE,
      }),
    [
      debouncedReportSearch,
      reportTypeFilter,
      reportStatusFilter,
      reportCategoryFilter,
      reportZoneFilter,
      reportFrom,
      reportTo,
      reportReporterFilter?.id,
      reportSortBy,
      reportSortDir,
      reportsPage,
    ]
  );
  const custodyItems = useAsync(
    () =>
      getAdminItems({
        type: 'found',
        heldAt: 'at-desk',
        status: custodyFilter === 'all' ? '' : custodyFilter,
        sortBy: custodyFilter === 'active' ? 'date' : 'createdAt',
        sortDir: custodyFilter === 'active' ? 'asc' : 'desc',
        page: custodyPage,
        limit: PAGE_SIZE,
      }),
    [custodyFilter, custodyPage]
  );
  const claims = useAsync(getAdminClaims, []);
  const flags = useAsync(getAdminFlags, []);
  const users = useAsync(getAdminUsers, []);
  const auditLogs = useAsync(
    () =>
      getAdminAudit({
        action: auditActionFilter,
        q: debouncedAuditSearch.trim(),
        page: auditPage,
        limit: PAGE_SIZE,
      }),
    [auditActionFilter, debouncedAuditSearch, auditPage]
  );
  const purgePreview = useAsync(getPurgePreview, []);

  function selectSection(sectionId) {
    setSearchParams(sectionId === 'dashboard' ? {} : { tab: sectionId }, { replace: true });
    setActionError('');
    setActionMessage('');
  }

  function askConfirm(config) {
    setActionError('');
    setActionMessage('');
    setConfirmState({ open: true, ...config });
  }

  async function executeConfirm() {
    if (!confirmState.run) return;
    setBusy(true);
    setActionError('');
    try {
      await confirmState.run();
      setConfirmState({ open: false });
    } catch (err) {
      setActionError(err.message || 'Action failed.');
      setConfirmState({ open: false });
    } finally {
      setBusy(false);
    }
  }

  async function reloadCoreData() {
    await Promise.all([
      overview.reload(),
      items.reload(),
      custodyItems.reload(),
      claims.reload(),
      auditLogs.reload(),
    ]);
  }

  function toggleSort(column) {
    if (reportSortBy === column) {
      setReportSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setReportSortBy(column);
      setReportSortDir(column === 'date' ? 'desc' : 'asc');
    }
    setReportsPage(1);
  }

  function renderSortIcon(column) {
    if (reportSortBy !== column) {
      return <ArrowUpDown size={13} strokeWidth={1.75} aria-hidden="true" />;
    }
    return reportSortDir === 'asc' ? (
      <ArrowUp size={13} strokeWidth={2} aria-hidden="true" />
    ) : (
      <ArrowDown size={13} strokeWidth={2} aria-hidden="true" />
    );
  }

  const indoorZones = useMemo(() => zones.filter((z) => z.indoor), [zones]);
  const outdoorZones = useMemo(() => zones.filter((z) => !z.indoor), [zones]);

  // Visible reports selection helpers
  const visibleReportList = useMemo(() => items.data?.items || [], [items.data]);
  const visibleIds = visibleReportList.map((i) => i._id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedReportIds.includes(id));

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      setSelectedReportIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedReportIds((prev) => [...new Set([...prev, ...visibleIds])]);
    }
  }

  function toggleSelectRow(id) {
    setSelectedReportIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function resetReportFilters() {
    setReportSearch('');
    setReportTypeFilter('');
    setReportStatusFilter('');
    setReportCategoryFilter('');
    setReportZoneFilter('');
    setReportFrom('');
    setReportTo('');
    setReportReporterFilter(null);
    setReportsPage(1);
    setSelectedReportIds([]);
  }

  const hasReportFilters = Boolean(
    reportSearch ||
      reportTypeFilter ||
      reportStatusFilter ||
      reportCategoryFilter ||
      reportZoneFilter ||
      reportFrom ||
      reportTo ||
      reportReporterFilter
  );

  // Claims grouped by status
  const allClaims = useMemo(() => claims.data?.claims || [], [claims.data]);
  const claimCounts = useMemo(() => {
    const counts = { pending: 0, approved: 0, rejected: 0, completed: 0 };
    for (const c of allClaims) {
      if (c.status in counts) counts[c.status] += 1;
    }
    return counts;
  }, [allClaims]);

  const filteredClaims = useMemo(
    () => allClaims.filter((c) => c.status === claimTab),
    [allClaims, claimTab]
  );
  const claimsPages = Math.max(1, Math.ceil(filteredClaims.length / PAGE_SIZE));
  const pagedClaims = filteredClaims.slice((claimsPage - 1) * PAGE_SIZE, claimsPage * PAGE_SIZE);

  // Flags pagination
  const allFlags = flags.data?.flags || [];
  const flagsPages = Math.max(1, Math.ceil(allFlags.length / PAGE_SIZE));
  const pagedFlags = allFlags.slice((flagsPage - 1) * PAGE_SIZE, flagsPage * PAGE_SIZE);

  // Users filtering
  const filteredUsers = useMemo(() => {
    const list = users.data?.users || [];
    const q = userSearch.trim().toLowerCase();
    return list.filter((u) => {
      if (userRoleFilter && u.role !== userRoleFilter) return false;
      if (userStatusFilter === 'active' && u.isBanned) return false;
      if (userStatusFilter === 'banned' && !u.isBanned) return false;
      if (q) {
        const matches =
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.usn || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [users.data, userSearch, userRoleFilter, userStatusFilter]);

  const usersPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const pagedUsers = filteredUsers.slice((usersPage - 1) * PAGE_SIZE, usersPage * PAGE_SIZE);

  const navCounts = {
    claims: overview.data?.pendingClaims ?? 0,
    custody: overview.data?.deskHeldItems ?? 0,
    flags: overview.data?.flaggedReports ?? 0,
  };

  function confirmCloseItem(item) {
    askConfirm({
      title: 'Close report',
      message: `Close ${item.refCode} ("${item.title}")? Any pending claims on this report will also close.`,
      confirmLabel: 'Close report',
      confirmVariant: 'danger',
      run: async () => {
        await updateAdminItemStatus(item._id, 'closed');
        setActionMessage(`Closed report ${item.refCode}.`);
        setDrawerItemId('');
        await reloadCoreData();
      },
    });
  }

  function confirmMarkReturned(item) {
    askConfirm({
      title: 'Mark report returned',
      message: `Mark ${item.refCode} ("${item.title}") as returned?`,
      confirmLabel: 'Mark returned',
      run: async () => {
        await updateAdminItemStatus(item._id, 'returned');
        setActionMessage(`Marked ${item.refCode} as returned.`);
        setDrawerItemId('');
        await reloadCoreData();
      },
    });
  }

  function confirmToggleHidden(item) {
    askConfirm({
      title: item.isHidden ? 'Unhide report' : 'Hide report',
      message: item.isHidden
        ? `Show ${item.refCode} ("${item.title}") on public browse again?`
        : `Hide ${item.refCode} ("${item.title}") from public browse?`,
      confirmLabel: item.isHidden ? 'Unhide' : 'Hide',
      confirmVariant: item.isHidden ? 'primary' : 'danger',
      run: async () => {
        await toggleAdminItemHidden(item._id, !item.isHidden);
        setActionMessage(`${item.isHidden ? 'Unhid' : 'Hid'} report ${item.refCode}.`);
        setDrawerItemId('');
        await reloadCoreData();
      },
    });
  }

  const sectionInfo = SECTION_META[activeSection];
  const todayMax = todayInputMax();

  return (
    <AdminPortalLayout
      activeSection={activeSection}
      onSelectSection={selectSection}
      counts={navCounts}
    >
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.heading}>{sectionInfo.title}</h1>
          <p className={styles.subhead}>{sectionInfo.subtitle}</p>
        </div>

        {activeSection === 'custody' && (
          <Button size="sm" variant="primary" onClick={() => setWalkInOpen(true)}>
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Log walk-in item</span>
          </Button>
        )}
      </header>

      {actionError && (
        <div role="alert" className={styles.bannerError}>
          {actionError}
        </div>
      )}
      {actionMessage && (
        <div role="status" className={styles.bannerInfo}>
          {actionMessage}
        </div>
      )}

      {activeSection === 'dashboard' && (
        <div className={styles.stack}>
          {overview.error ? (
            <ErrorState message="Could not load dashboard metrics." onRetry={overview.reload} />
          ) : (
            <>
              <section aria-label="Portal summary" className={styles.metricsGrid}>
                <button
                  type="button"
                  onClick={() => {
                    resetReportFilters();
                    setReportTypeFilter('lost');
                    setReportStatusFilter('active');
                    selectSection('reports');
                  }}
                  className={styles.metricCard}
                >
                  <span className={styles.metricNum}>
                    {overview.loading ? '...' : overview.data?.openLostItems ?? 0}
                  </span>
                  <span className={styles.metricLabel}>Open lost reports</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetReportFilters();
                    setReportTypeFilter('found');
                    setReportStatusFilter('active');
                    selectSection('reports');
                  }}
                  className={styles.metricCard}
                >
                  <span className={styles.metricNum}>
                    {overview.loading ? '...' : overview.data?.openFoundItems ?? 0}
                  </span>
                  <span className={styles.metricLabel}>Open found reports</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClaimTab('pending');
                    setClaimsPage(1);
                    selectSection('claims');
                  }}
                  className={styles.metricCard}
                >
                  <span className={styles.metricNum}>
                    {overview.loading ? '...' : overview.data?.pendingClaims ?? 0}
                  </span>
                  <span className={styles.metricLabel}>Pending claims</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustodyFilter('active');
                    setCustodyPage(1);
                    selectSection('custody');
                  }}
                  className={styles.metricCard}
                >
                  <span className={styles.metricNum}>
                    {overview.loading ? '...' : overview.data?.deskHeldItems ?? 0}
                  </span>
                  <span className={styles.metricLabel}>Held at Security desk</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFlagsPage(1);
                    selectSection('flags');
                  }}
                  className={styles.metricCard}
                >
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
                    <p className={styles.emptyInline}>No pending claims, flags, or overdue desk items.</p>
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
                                    ? `Desk > 7d`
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
                                onClick={() => setReviewClaimId(entry.id)}
                              >
                                Review
                              </Button>
                            ) : entry.kind === 'desk-aging' ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setCustodyFilter('active');
                                  selectSection('custody');
                                }}
                              >
                                Open desk
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => selectSection('flags')}
                              >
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
                    <Button size="sm" variant="ghost" onClick={() => selectSection('activity')}>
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
      )}

      {activeSection === 'reports' && (
        <section aria-label="Reports management" className={styles.card}>
          <div className={styles.reportsToolbar}>
            <div className={styles.searchWrap}>
              <label htmlFor="admin-report-search" className={styles.filterLabel}>
                Search
              </label>
              <div className={styles.searchInputBox}>
                <Search size={17} strokeWidth={1.75} className={styles.searchIcon} aria-hidden="true" />
                <input
                  id="admin-report-search"
                  type="search"
                  placeholder="Ref code, title, brand, or color"
                  value={reportSearch}
                  onChange={(e) => {
                    setReportSearch(e.target.value);
                    setReportsPage(1);
                  }}
                  className={styles.searchInput}
                />
              </div>
            </div>

            <Select
              label="Type"
              value={reportTypeFilter}
              onChange={(e) => {
                setReportTypeFilter(e.target.value);
                setReportsPage(1);
              }}
            >
              <option value="">All types</option>
              <option value="lost">Lost</option>
              <option value="found">Found</option>
            </Select>

            <Select
              label="Status"
              value={reportStatusFilter}
              onChange={(e) => {
                setReportStatusFilter(e.target.value);
                setReportsPage(1);
              }}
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
              value={reportCategoryFilter}
              onChange={(e) => {
                setReportCategoryFilter(e.target.value);
                setReportsPage(1);
              }}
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
              value={reportZoneFilter}
              onChange={(e) => {
                setReportZoneFilter(e.target.value);
                setReportsPage(1);
              }}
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
                max={reportTo || todayMax}
                value={reportFrom}
                onChange={(e) => {
                  setReportFrom(e.target.value);
                  setReportsPage(1);
                }}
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
                min={reportFrom || undefined}
                max={todayMax}
                value={reportTo}
                onChange={(e) => {
                  setReportTo(e.target.value);
                  setReportsPage(1);
                }}
                className={styles.compactInput}
              />
            </div>

            {hasReportFilters && (
              <div className={styles.resetCell}>
                <Button size="sm" variant="ghost" onClick={resetReportFilters}>
                  Reset
                </Button>
              </div>
            )}
          </div>

          {reportReporterFilter && (
            <div className={styles.chipRow}>
              <span className={styles.filterChip}>
                <span>Reporter: {reportReporterFilter.name}</span>
                <button
                  type="button"
                  aria-label="Clear reporter filter"
                  onClick={() => {
                    setReportReporterFilter(null);
                    setReportsPage(1);
                  }}
                  className={styles.chipClose}
                >
                  <X size={13} strokeWidth={2} aria-hidden="true" />
                </button>
              </span>
            </div>
          )}

          {selectedReportIds.length > 0 && (
            <div role="region" aria-label="Bulk report actions" className={styles.bulkBar}>
              <span className={styles.bulkCount}>{selectedReportIds.length} selected</span>
              <div className={styles.bulkActions}>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() =>
                    askConfirm({
                      title: 'Close selected reports',
                      message: `Close ${selectedReportIds.length} selected report(s)? Any pending claims on them will also close.`,
                      confirmLabel: 'Close selected',
                      confirmVariant: 'danger',
                      run: async () => {
                        const res = await bulkUpdateAdminItems(selectedReportIds, 'close');
                        setSelectedReportIds([]);
                        setActionMessage(`Closed ${res.updatedCount} report(s).`);
                        await reloadCoreData();
                      },
                    })
                  }
                >
                  Close
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    askConfirm({
                      title: 'Hide selected reports',
                      message: `Hide ${selectedReportIds.length} selected report(s) from public browse?`,
                      confirmLabel: 'Hide selected',
                      confirmVariant: 'danger',
                      run: async () => {
                        const res = await bulkUpdateAdminItems(selectedReportIds, 'hide');
                        setSelectedReportIds([]);
                        setActionMessage(`Hid ${res.updatedCount} report(s) from public browse.`);
                        await reloadCoreData();
                      },
                    })
                  }
                >
                  Hide
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelectedReportIds([])}>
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
              onAction={resetReportFilters}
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
                          onChange={toggleSelectAllVisible}
                        />
                      </th>
                      <th scope="col">
                        <button
                          type="button"
                          onClick={() => toggleSort('refCode')}
                          className={styles.sortBtn}
                        >
                          <span>Ref</span>
                          {renderSortIcon('refCode')}
                        </button>
                      </th>
                      <th scope="col">
                        <button
                          type="button"
                          onClick={() => toggleSort('title')}
                          className={styles.sortBtn}
                        >
                          <span>Report</span>
                          {renderSortIcon('title')}
                        </button>
                      </th>
                      <th scope="col">
                        <button
                          type="button"
                          onClick={() => toggleSort('zone')}
                          className={styles.sortBtn}
                        >
                          <span>Location</span>
                          {renderSortIcon('zone')}
                        </button>
                      </th>
                      <th scope="col">
                        <button
                          type="button"
                          onClick={() => toggleSort('date')}
                          className={styles.sortBtn}
                        >
                          <span>Date</span>
                          {renderSortIcon('date')}
                        </button>
                      </th>
                      <th scope="col">
                        <button
                          type="button"
                          onClick={() => toggleSort('status')}
                          className={styles.sortBtn}
                        >
                          <span>Status</span>
                          {renderSortIcon('status')}
                        </button>
                      </th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleReportList.map((item) => {
                      const isChecked = selectedReportIds.includes(item._id);
                      const isActiveStatus = ['open', 'matched', 'claim-pending'].includes(
                        item.status
                      );
                      return (
                        <tr
                          key={item._id}
                          onClick={() => setDrawerItemId(item._id)}
                          className={`${styles.clickableRow} ${isChecked ? styles.selectedRow : ''}`}
                        >
                          <td className={styles.checkCol} onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              aria-label={`Select ${item.refCode}`}
                              checked={isChecked}
                              onChange={() => toggleSelectRow(item._id)}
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
                                  setDrawerItemId(item._id);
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
                                  onClick={() => confirmMarkReturned(item)}
                                >
                                  Mark returned
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setDrawerItemId(item._id)}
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
                                    onClick: () => setDrawerItemId(item._id),
                                  },
                                  ...(item.status !== 'closed' && item.status !== 'returned'
                                    ? [
                                        {
                                          id: 'close',
                                          label: 'Close report',
                                          icon: Ban,
                                          tone: 'danger',
                                          onClick: () => confirmCloseItem(item),
                                        },
                                      ]
                                    : []),
                                  {
                                    id: 'hide',
                                    label: item.isHidden ? 'Unhide report' : 'Hide report',
                                    icon: item.isHidden ? Eye : EyeOff,
                                    tone: item.isHidden ? 'default' : 'danger',
                                    onClick: () => confirmToggleHidden(item),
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
                page={reportsPage}
                pages={items.data?.pages || 1}
                onPageChange={setReportsPage}
              />
            </>
          )}
        </section>
      )}

      {activeSection === 'claims' && (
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
                  onClick={() => {
                    setClaimTab(t.id);
                    setClaimsPage(1);
                  }}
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
          ) : filteredClaims.length === 0 ? (
            <EmptyState
              embedded
              message={`No ${claimTab} claims right now.`}
              onAction={() => selectSection('dashboard')}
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
                          onClick={() => setReviewClaimId(claim._id)}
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
                                setReviewClaimId(claim._id);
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
                              onClick={() => setReviewClaimId(claim._id)}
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
              <Pagination page={claimsPage} pages={claimsPages} onPageChange={setClaimsPage} />
            </>
          )}
        </section>
      )}

      {activeSection === 'custody' && (
        <section aria-label="Security desk custody" className={styles.card}>
          <div className={styles.filterBar}>
            <Select
              label="Custody view"
              value={custodyFilter}
              onChange={(e) => {
                setCustodyFilter(e.target.value);
                setCustodyPage(1);
              }}
            >
              <option value="active">Currently at Security desk</option>
              <option value="returned">Handed over / returned</option>
              <option value="all">All desk records</option>
            </Select>
          </div>

          {custodyItems.loading ? (
            <TableSkeleton rows={5} />
          ) : custodyItems.error ? (
            <ErrorState message="Could not load Security desk items." onRetry={custodyItems.reload} />
          ) : (custodyItems.data?.items || []).length === 0 ? (
            <EmptyState
              embedded
              message="No items held at the Security desk for this view."
              onAction={() => setWalkInOpen(true)}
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
                                onClick={() => setHandoverItem(item)}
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
                page={custodyPage}
                pages={custodyItems.data?.pages || 1}
                onPageChange={setCustodyPage}
              />
            </>
          )}
        </section>
      )}

      {activeSection === 'flags' && (
        <section aria-label="Flagged items" className={styles.card}>
          {flags.loading ? (
            <TableSkeleton rows={4} />
          ) : flags.error ? (
            <ErrorState message="Could not load flagged items." onRetry={flags.reload} />
          ) : allFlags.length === 0 ? (
            <EmptyState
              embedded
              message="No reports have been flagged."
              onAction={() => selectSection('dashboard')}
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
                              onClick={() =>
                                askConfirm({
                                  title: flag.resolved ? 'Reopen flag' : 'Resolve flag',
                                  message: flag.resolved
                                    ? 'Reopen this flag for review?'
                                    : 'Mark this flag as resolved?',
                                  confirmLabel: flag.resolved ? 'Reopen' : 'Resolve',
                                  run: async () => {
                                    await updateAdminFlag(flag._id, !flag.resolved);
                                    setActionMessage(
                                      flag.resolved ? 'Reopened flag.' : 'Resolved flag.'
                                    );
                                    await Promise.all([
                                      flags.reload(),
                                      overview.reload(),
                                      auditLogs.reload(),
                                    ]);
                                  },
                                })
                              }
                            >
                              {flag.resolved ? 'Reopen' : 'Resolve'}
                            </Button>
                            {flag.item && !flag.item.isHidden && (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() =>
                                  askConfirm({
                                    title: 'Hide flagged report',
                                    message: `Hide ${flag.item.refCode} from public browse and resolve this flag?`,
                                    confirmLabel: 'Hide report',
                                    confirmVariant: 'danger',
                                    run: async () => {
                                      await toggleAdminItemHidden(flag.item._id, true);
                                      if (!flag.resolved) {
                                        await updateAdminFlag(flag._id, true);
                                      }
                                      setActionMessage(
                                        `Hid report ${flag.item.refCode} and resolved flag.`
                                      );
                                      await Promise.all([
                                        flags.reload(),
                                        items.reload(),
                                        overview.reload(),
                                        auditLogs.reload(),
                                      ]);
                                    },
                                  })
                                }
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
              <Pagination page={flagsPage} pages={flagsPages} onPageChange={setFlagsPage} />
            </>
          )}
        </section>
      )}

      {activeSection === 'users' && (
        <section aria-label="Accounts" className={styles.card}>
          <div className={styles.usersFilterBar}>
            <TextField
              label="Search users"
              type="search"
              placeholder="Name, email, or USN"
              value={userSearch}
              onChange={(e) => {
                setUserSearch(e.target.value);
                setUsersPage(1);
              }}
            />

            <Select
              label="Role"
              value={userRoleFilter}
              onChange={(e) => {
                setUserRoleFilter(e.target.value);
                setUsersPage(1);
              }}
            >
              <option value="">All roles</option>
              <option value="student">Student</option>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </Select>

            <Select
              label="Status"
              value={userStatusFilter}
              onChange={(e) => {
                setUserStatusFilter(e.target.value);
                setUsersPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="banned">Disabled</option>
            </Select>
          </div>

          {users.loading ? (
            <TableSkeleton rows={5} />
          ) : users.error ? (
            <ErrorState message="Could not load users." onRetry={users.reload} />
          ) : filteredUsers.length === 0 ? (
            <EmptyState
              embedded
              message="No accounts match your filters."
              onAction={() => {
                setUserSearch('');
                setUserRoleFilter('');
                setUserStatusFilter('');
                setUsersPage(1);
              }}
              actionLabel="Reset filters"
            />
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Email</th>
                      <th scope="col">USN</th>
                      <th scope="col">Role</th>
                      <th scope="col">Reports</th>
                      <th scope="col">Joined</th>
                      <th scope="col">Status</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedUsers.map((u) => (
                      <tr key={u._id}>
                        <td>{u.name}</td>
                        <td className="mono">{u.email}</td>
                        <td className="mono">{u.usn || 'None'}</td>
                        <td className={styles.roleCell}>{u.role}</td>
                        <td className="mono">{u.reportsCount ?? 0}</td>
                        <td className={styles.dateCell}>{formatDate(u.createdAt)}</td>
                        <td>
                          <StatusLabel
                            status={u.isBanned ? 'rejected' : 'open'}
                            label={u.isBanned ? 'Disabled' : 'Active'}
                          />
                        </td>
                        <td>
                          <AdminMenu
                            label={`Actions for ${u.name}`}
                            items={[
                              {
                                id: 'view-reports',
                                label: 'View reports',
                                icon: FileText,
                                onClick: () => {
                                  resetReportFilters();
                                  setReportReporterFilter({ id: u._id, name: u.name });
                                  selectSection('reports');
                                },
                              },
                              ...(!u.isPrimaryAdmin
                                ? [
                                    {
                                      id: 'toggle-ban',
                                      label: u.isBanned ? 'Enable account' : 'Disable account',
                                      icon: u.isBanned ? CheckCircle2 : Ban,
                                      tone: u.isBanned ? 'default' : 'danger',
                                      onClick: () =>
                                        askConfirm({
                                          title: u.isBanned ? 'Enable account' : 'Disable account',
                                          message: u.isBanned
                                            ? `Enable login access for ${u.name} (${u.email})?`
                                            : `Disable login access for ${u.name} (${u.email})?`,
                                          confirmLabel: u.isBanned ? 'Enable' : 'Disable',
                                          confirmVariant: u.isBanned ? 'primary' : 'danger',
                                          run: async () => {
                                            await updateAdminUser(u._id, { isBanned: !u.isBanned });
                                            setActionMessage(
                                              `${u.isBanned ? 'Enabled' : 'Disabled'} ${u.name}.`
                                            );
                                            await Promise.all([
                                              users.reload(),
                                              overview.reload(),
                                              auditLogs.reload(),
                                            ]);
                                          },
                                        }),
                                    },
                                  ]
                                : []),
                              ...(u.role !== 'admin' && !u.isPrimaryAdmin
                                ? [
                                    {
                                      id: 'make-admin',
                                      label: 'Make admin',
                                      icon: UserCheck,
                                      tone: 'danger',
                                      onClick: () =>
                                        askConfirm({
                                          title: 'Promote to Admin',
                                          message: `Grant full Security desk & Admin portal access to ${u.name} (${u.email})?`,
                                          confirmLabel: 'Make admin',
                                          confirmVariant: 'danger',
                                          run: async () => {
                                            await updateAdminUser(u._id, { role: 'admin' });
                                            setActionMessage(`Promoted ${u.name} to Admin.`);
                                            await Promise.all([
                                              users.reload(),
                                              overview.reload(),
                                              auditLogs.reload(),
                                            ]);
                                          },
                                        }),
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={usersPage} pages={usersPages} onPageChange={setUsersPage} />
            </>
          )}
        </section>
      )}

      {activeSection === 'activity' && (
        <section aria-label="Admin activity log" className={styles.card}>
          <div className={styles.usersFilterBar}>
            <TextField
              label="Search activity"
              type="search"
              placeholder="Admin, ref code, title, or USN"
              value={auditSearch}
              onChange={(e) => {
                setAuditSearch(e.target.value);
                setAuditPage(1);
              }}
            />

            <Select
              label="Action type"
              value={auditActionFilter}
              onChange={(e) => {
                setAuditActionFilter(e.target.value);
                setAuditPage(1);
              }}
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
            <EmptyState
              embedded
              message="No admin activity matches this filter."
              onAction={() => {
                setAuditActionFilter('');
                setAuditSearch('');
                setAuditPage(1);
              }}
              actionLabel="Reset filter"
            />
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
                page={auditPage}
                pages={auditLogs.data?.pages || 1}
                onPageChange={setAuditPage}
              />
            </>
          )}
        </section>
      )}

      {activeSection === 'settings' && (
        <div className={styles.settingsGrid}>
          <section aria-label="Security desk configuration" className={styles.card}>
            <h2 className={styles.cardTitle}>Security desk</h2>
            <p className={styles.cardSubhead}>
              Shown on Report lost/found steps and student portal instructions.
            </p>
            <dl className={styles.settingsDl}>
              <div className={styles.settingsRow}>
                <dt>Location</dt>
                <dd>{desk?.name || 'Security desk, Admin building'}</dd>
              </div>
              <div className={styles.settingsRow}>
                <dt>Hours</dt>
                <dd>{desk?.hours || 'Mon to Sat, 9:00 to 17:00'}</dd>
              </div>
              <div className={styles.settingsRow}>
                <dt>Contact email</dt>
                <dd className="mono">{desk?.contactEmail || 'security@campus.edu'}</dd>
              </div>
            </dl>
          </section>

          <section aria-label="Purge closed data" className={styles.dangerCard}>
            <div className={styles.dangerHead}>
              <ShieldAlert size={18} strokeWidth={1.75} className={styles.dangerIcon} aria-hidden="true" />
              <div>
                <h2 className={styles.cardTitle}>Data retention & purge</h2>
                <p className={styles.cardSubhead}>
                  Permanently remove closed, expired, and returned records older than 1 year.
                </p>
              </div>
            </div>

            <div className={styles.previewBox}>
              <span>Eligible for purge right now:</span>
              <strong>
                {purgePreview.loading
                  ? 'Calculating...'
                  : `${purgePreview.data?.itemsCount ?? 0} report(s) · ${
                      purgePreview.data?.claimsCount ?? 0
                    } claim(s) · ${purgePreview.data?.matchesCount ?? 0} match(es) · ${
                      purgePreview.data?.flagsCount ?? 0
                    } flag(s)`}
              </strong>
            </div>

            <div>
              <Button
                size="sm"
                variant="danger"
                onClick={async () => {
                  await purgePreview.reload();
                  setPurgeOpen(true);
                }}
              >
                <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Purge closed data</span>
              </Button>
            </div>
          </section>
        </div>
      )}

      <ReportDrawer
        itemId={drawerItemId}
        onClose={() => setDrawerItemId('')}
        onMarkReturned={confirmMarkReturned}
        onCloseItem={confirmCloseItem}
        onToggleHidden={confirmToggleHidden}
        onReviewClaim={(claimId) => {
          setDrawerItemId('');
          setReviewClaimId(claimId);
        }}
      />

      <ClaimReviewModal
        claimId={reviewClaimId}
        onClose={() => setReviewClaimId('')}
        onUpdated={async (decision, claim) => {
          setActionMessage(
            `${decision === 'approve' ? 'Approved' : 'Rejected'} claim for ${
              claim.item?.refCode || 'report'
            }.`
          );
          await reloadCoreData();
        }}
        onHandoverItem={(item) => setHandoverItem(item)}
      />

      <HandoverDialog
        item={handoverItem}
        onClose={() => setHandoverItem(null)}
        onCompleted={async (updated) => {
          setActionMessage(`Recorded desk handover for ${updated.refCode} (ID verified).`);
          await reloadCoreData();
        }}
      />

      <WalkInDialog
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        onCreated={async (created) => {
          setActionMessage(`Logged walk-in item ${created.refCode} at Security desk.`);
          await reloadCoreData();
        }}
      />

      <PurgeDialog
        open={purgeOpen}
        preview={purgePreview.data}
        busy={busy}
        onClose={() => {
          if (!busy) setPurgeOpen(false);
        }}
        onConfirm={async (confirmText) => {
          setBusy(true);
          setActionError('');
          try {
            const res = await purgeAdminClosedData(confirmText);
            setPurgeOpen(false);
            setActionMessage(
              `Purged ${res.deletedItems} closed report(s), ${res.deletedClaims} claim(s), ${res.deletedMatches} match(es), and ${res.deletedFlags} flag(s).`
            );
            await Promise.all([reloadCoreData(), purgePreview.reload()]);
          } catch (err) {
            setActionError(err.message || 'Purge failed.');
            setPurgeOpen(false);
          } finally {
            setBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title || 'Confirm action'}
        message={confirmState.message || ''}
        confirmLabel={confirmState.confirmLabel || 'Confirm'}
        confirmVariant={confirmState.confirmVariant || 'primary'}
        busy={busy}
        onConfirm={executeConfirm}
        onCancel={() => {
          if (!busy) setConfirmState({ open: false });
        }}
      />
    </AdminPortalLayout>
  );
}
