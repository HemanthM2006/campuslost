import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { AdminAudit } from '../components/admin/AdminAudit.jsx';
import { AdminClaims } from '../components/admin/AdminClaims.jsx';
import { AdminCustody } from '../components/admin/AdminCustody.jsx';
import { AdminFlags } from '../components/admin/AdminFlags.jsx';
import { AdminItems } from '../components/admin/AdminItems.jsx';
import { AdminOverview } from '../components/admin/AdminOverview.jsx';
import { VALID_ADMIN_SECTIONS } from '../components/admin/adminSections.js';
import { AdminSettings } from '../components/admin/AdminSettings.jsx';
import { AdminUsers } from '../components/admin/AdminUsers.jsx';
import { ClaimReviewModal } from '../components/admin/ClaimReviewModal.jsx';
import { HandoverDialog, PurgeDialog, WalkInDialog } from '../components/admin/DeskDialogs.jsx';
import { ReportDrawer } from '../components/admin/ReportDrawer.jsx';
import { AdminPortalLayout } from '../components/layout/AdminPortalLayout.jsx';
import { Button } from '../components/ui/Button.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { useMeta } from '../context/MetaContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { todayInputMax } from '../utils/format.js';
import styles from './Admin.module.css';

const PAGE_SIZE = 12;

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

export function Admin() {
  useDocumentTitle('Admin portal');
  const { categories, zones, desk, formatLocation } = useMeta();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') || 'dashboard';
  const activeSection = VALID_ADMIN_SECTIONS.has(rawTab) ? rawTab : 'dashboard';

  // Reports state
  const [reportSearch, setReportSearch] = useState('');
  const debouncedReportSearch = useDebounce(reportSearch, 250);
  const [reportTypeFilter, setReportTypeFilter] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState('');
  const [reportCategoryFilter, setReportCategoryFilter] = useState('');
  const [reportZoneFilter, setReportZoneFilter] = useState('');
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');
  const [reportReporterFilter, setReportReporterFilter] = useState(null);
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

  // Settings & confirmation dialogs
  const [purgeOpen, setPurgeOpen] = useState(false);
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

  const indoorZones = useMemo(() => zones.filter((z) => z.indoor), [zones]);
  const outdoorZones = useMemo(() => zones.filter((z) => !z.indoor), [zones]);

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

  function confirmBulkClose() {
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
    });
  }

  function confirmBulkHide() {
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
    });
  }

  function confirmResolveFlag(flag) {
    askConfirm({
      title: flag.resolved ? 'Reopen flag' : 'Resolve flag',
      message: flag.resolved ? 'Reopen this flag for review?' : 'Mark this flag as resolved?',
      confirmLabel: flag.resolved ? 'Reopen' : 'Resolve',
      run: async () => {
        await updateAdminFlag(flag._id, !flag.resolved);
        setActionMessage(flag.resolved ? 'Reopened flag.' : 'Resolved flag.');
        await Promise.all([flags.reload(), overview.reload(), auditLogs.reload()]);
      },
    });
  }

  function confirmHideFlagItem(flag) {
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
        setActionMessage(`Hid report ${flag.item.refCode} and resolved flag.`);
        await Promise.all([
          flags.reload(),
          items.reload(),
          overview.reload(),
          auditLogs.reload(),
        ]);
      },
    });
  }

  function confirmToggleBanUser(targetUser) {
    askConfirm({
      title: targetUser.isBanned ? 'Enable account' : 'Disable account',
      message: targetUser.isBanned
        ? `Enable login access for ${targetUser.name} (${targetUser.email})?`
        : `Disable login access for ${targetUser.name} (${targetUser.email})?`,
      confirmLabel: targetUser.isBanned ? 'Enable' : 'Disable',
      confirmVariant: targetUser.isBanned ? 'primary' : 'danger',
      run: async () => {
        await updateAdminUser(targetUser._id, { isBanned: !targetUser.isBanned });
        setActionMessage(`${targetUser.isBanned ? 'Enabled' : 'Disabled'} ${targetUser.name}.`);
        await Promise.all([users.reload(), overview.reload(), auditLogs.reload()]);
      },
    });
  }

  function confirmPromoteUser(targetUser) {
    askConfirm({
      title: 'Promote to Admin',
      message: `Grant full Security desk & Admin portal access to ${targetUser.name} (${targetUser.email})?`,
      confirmLabel: 'Make admin',
      confirmVariant: 'danger',
      run: async () => {
        await updateAdminUser(targetUser._id, { role: 'admin' });
        setActionMessage(`Promoted ${targetUser.name} to Admin.`);
        await Promise.all([users.reload(), overview.reload(), auditLogs.reload()]);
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
        <AdminOverview
          overview={overview}
          onOpenReports={(type, status) => {
            resetReportFilters();
            setReportTypeFilter(type);
            setReportStatusFilter(status);
            selectSection('reports');
          }}
          onOpenClaims={() => {
            setClaimTab('pending');
            setClaimsPage(1);
            selectSection('claims');
          }}
          onOpenCustody={() => {
            setCustodyFilter('active');
            setCustodyPage(1);
            selectSection('custody');
          }}
          onOpenFlags={() => {
            setFlagsPage(1);
            selectSection('flags');
          }}
          onOpenActivity={() => selectSection('activity')}
          onReviewClaim={setReviewClaimId}
        />
      )}

      {activeSection === 'reports' && (
        <AdminItems
          items={items}
          categories={categories}
          indoorZones={indoorZones}
          outdoorZones={outdoorZones}
          todayMax={todayMax}
          formatLocation={formatLocation}
          search={reportSearch}
          onSearchChange={(val) => {
            setReportSearch(val);
            setReportsPage(1);
          }}
          typeFilter={reportTypeFilter}
          onTypeChange={(val) => {
            setReportTypeFilter(val);
            setReportsPage(1);
          }}
          statusFilter={reportStatusFilter}
          onStatusChange={(val) => {
            setReportStatusFilter(val);
            setReportsPage(1);
          }}
          categoryFilter={reportCategoryFilter}
          onCategoryChange={(val) => {
            setReportCategoryFilter(val);
            setReportsPage(1);
          }}
          zoneFilter={reportZoneFilter}
          onZoneChange={(val) => {
            setReportZoneFilter(val);
            setReportsPage(1);
          }}
          dateFrom={reportFrom}
          onDateFromChange={(val) => {
            setReportFrom(val);
            setReportsPage(1);
          }}
          dateTo={reportTo}
          onDateToChange={(val) => {
            setReportTo(val);
            setReportsPage(1);
          }}
          reporterFilter={reportReporterFilter}
          onClearReporter={() => {
            setReportReporterFilter(null);
            setReportsPage(1);
          }}
          hasFilters={hasReportFilters}
          onResetFilters={resetReportFilters}
          sortBy={reportSortBy}
          sortDir={reportSortDir}
          onToggleSort={toggleSort}
          selectedIds={selectedReportIds}
          allVisibleSelected={allVisibleSelected}
          onToggleSelectAll={toggleSelectAllVisible}
          onToggleSelectRow={toggleSelectRow}
          onClearSelection={() => setSelectedReportIds([])}
          onBulkClose={confirmBulkClose}
          onBulkHide={confirmBulkHide}
          onInspectItem={setDrawerItemId}
          onMarkReturned={confirmMarkReturned}
          onCloseItem={confirmCloseItem}
          onToggleHidden={confirmToggleHidden}
          page={reportsPage}
          onPageChange={setReportsPage}
        />
      )}

      {activeSection === 'claims' && (
        <AdminClaims
          claims={claims}
          claimTab={claimTab}
          onTabChange={(tabId) => {
            setClaimTab(tabId);
            setClaimsPage(1);
          }}
          claimCounts={claimCounts}
          pagedClaims={pagedClaims}
          filteredCount={filteredClaims.length}
          page={claimsPage}
          pages={claimsPages}
          onPageChange={setClaimsPage}
          onReviewClaim={setReviewClaimId}
          onBackToDashboard={() => selectSection('dashboard')}
        />
      )}

      {activeSection === 'custody' && (
        <AdminCustody
          custodyItems={custodyItems}
          custodyFilter={custodyFilter}
          onFilterChange={(val) => {
            setCustodyFilter(val);
            setCustodyPage(1);
          }}
          page={custodyPage}
          onPageChange={setCustodyPage}
          onOpenWalkIn={() => setWalkInOpen(true)}
          onHandoverItem={setHandoverItem}
          formatLocation={formatLocation}
        />
      )}

      {activeSection === 'flags' && (
        <AdminFlags
          flags={flags}
          allCount={allFlags.length}
          pagedFlags={pagedFlags}
          page={flagsPage}
          pages={flagsPages}
          onPageChange={setFlagsPage}
          onBackToDashboard={() => selectSection('dashboard')}
          onResolveFlag={confirmResolveFlag}
          onHideFlagItem={confirmHideFlagItem}
        />
      )}

      {activeSection === 'users' && (
        <AdminUsers
          users={users}
          filteredCount={filteredUsers.length}
          pagedUsers={pagedUsers}
          search={userSearch}
          roleFilter={userRoleFilter}
          statusFilter={userStatusFilter}
          onSearchChange={(val) => {
            setUserSearch(val);
            setUsersPage(1);
          }}
          onRoleFilterChange={(val) => {
            setUserRoleFilter(val);
            setUsersPage(1);
          }}
          onStatusFilterChange={(val) => {
            setUserStatusFilter(val);
            setUsersPage(1);
          }}
          onResetFilters={() => {
            setUserSearch('');
            setUserRoleFilter('');
            setUserStatusFilter('');
            setUsersPage(1);
          }}
          page={usersPage}
          pages={usersPages}
          onPageChange={setUsersPage}
          onViewUserReports={(targetUser) => {
            resetReportFilters();
            setReportReporterFilter({ id: targetUser._id, name: targetUser.name });
            selectSection('reports');
          }}
          onToggleBanUser={confirmToggleBanUser}
          onPromoteUser={confirmPromoteUser}
        />
      )}

      {activeSection === 'activity' && (
        <AdminAudit
          auditLogs={auditLogs}
          actionFilter={auditActionFilter}
          search={auditSearch}
          onActionFilterChange={(val) => {
            setAuditActionFilter(val);
            setAuditPage(1);
          }}
          onSearchChange={(val) => {
            setAuditSearch(val);
            setAuditPage(1);
          }}
          onResetFilters={() => {
            setAuditActionFilter('');
            setAuditSearch('');
            setAuditPage(1);
          }}
          page={auditPage}
          onPageChange={setAuditPage}
        />
      )}

      {activeSection === 'settings' && (
        <AdminSettings
          desk={desk}
          purgePreview={purgePreview}
          onOpenPurge={async () => {
            await purgePreview.reload();
            setPurgeOpen(true);
          }}
        />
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
