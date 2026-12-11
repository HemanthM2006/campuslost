import { Bell, ClipboardCheck, Compass, FileText, Inbox } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getIncomingClaims, getMyClaims } from '../api/claims.js';
import { getMyItems } from '../api/items.js';
import { dismissMatch, getMyMatches } from '../api/matches.js';
import { getNotifications, markAllNotificationsRead } from '../api/notifications.js';
import { ItemList } from '../components/items/ItemList.jsx';
import { MatchBreakdown } from '../components/items/MatchBreakdown.jsx';
import { PageHero } from '../components/layout/PageHero.jsx';
import { ItemRowSkeleton } from '../components/skeletons/ItemRowSkeleton.jsx';
import { MatchListSkeleton } from '../components/skeletons/MatchListSkeleton.jsx';
import { TableSkeleton } from '../components/skeletons/TableSkeleton.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { RefCode } from '../components/ui/RefCode.jsx';
import { StatusLabel } from '../components/ui/StatusLabel.jsx';
import { Tabs } from '../components/ui/Tabs.jsx';
import { useAuth } from '../context/useAuth.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDateTime } from '../utils/format.js';
import styles from './MyActivity.module.css';

const TAB_IDS = ['reports', 'matches', 'claims-mine', 'claims-incoming', 'notifications'];

export function MyActivity() {
  useDocumentTitle('My activity');
  const { user, setUnreadCount } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const activeTab = TAB_IDS.includes(urlTab) ? urlTab : 'reports';
  const [dismissingId, setDismissingId] = useState('');

  const myItems = useAsync(getMyItems, []);
  const myMatches = useAsync(getMyMatches, []);
  const myClaims = useAsync(getMyClaims, []);
  const incomingClaims = useAsync(getIncomingClaims, []);
  const notificationsState = useAsync(getNotifications, []);

  function handleTabChange(nextTab) {
    setSearchParams({ tab: nextTab }, { replace: true });
  }

  useEffect(() => {
    if (activeTab === 'notifications') {
      markAllNotificationsRead()
        .then(() => {
          setUnreadCount(0);
          notificationsState.setData((prev) =>
            prev
              ? {
                  ...prev,
                  unreadCount: 0,
                  notifications: (prev.notifications || []).map((n) => ({ ...n, read: true })),
                }
              : prev
          );
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  async function handleDismissMatch(matchId) {
    setDismissingId(matchId);
    try {
      await dismissMatch(matchId);
      await myMatches.reload();
    } finally {
      setDismissingId('');
    }
  }

  const myReportsList = myItems.data?.items || [];
  const openReportCount = myReportsList.filter((item) =>
    ['open', 'matched', 'claim-pending'].includes(item.status)
  ).length;
  const newMatchesCount = myMatches.data?.matches?.length ?? 0;
  const pendingClaimsCount = [
    ...(myClaims.data?.claims || []),
    ...(incomingClaims.data?.claims || []),
  ].filter((claim) => claim.status === 'pending').length;
  const incomingPendingCount = (incomingClaims.data?.claims || []).filter(
    (claim) => claim.status === 'pending'
  ).length;

  const tabs = [
    { id: 'reports', label: 'My reports', count: myReportsList.length },
    { id: 'matches', label: 'Matches', count: myMatches.data?.matches?.length },
    { id: 'claims-mine', label: 'Claims I made', count: myClaims.data?.claims?.length },
    {
      id: 'claims-incoming',
      label: 'Claims on my items',
      count: incomingClaims.data?.claims?.length,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      count: notificationsState.data?.unreadCount || 0,
    },
  ];

  const myItemIdSet = new Set(myReportsList.map((i) => i._id));

  // Strong matches for things this user lost: shown as a banner above the tabs.
  const strongFinds = (myMatches.data?.matches || []).filter(
    (m) =>
      (m.tier === 'very-likely' || m.tier === 'likely' || m.source === 'finder-reported') &&
      (m.lostItem?.isOwner || myItemIdSet.has(m.lostItem?._id)) &&
      m.foundItem &&
      !m.foundItem.isOwner
  );
  const topFind = strongFinds[0];

  return (
    <div className={styles.page}>
      <PageHero
        title="My activity"
        subtitle={`Signed in as ${user?.name || 'User'} (${user?.email || ''}).`}
        size="sm"
      />

      <div className={styles.container}>
        <div className={styles.floatingCard}>
          {topFind && (
            <div className={styles.goodNews} role="status">
              <div>
                <p className={styles.goodNewsTitle}>
                  {strongFinds.length > 1
                    ? `Good news: ${strongFinds.length} of your lost items have likely been found`
                    : topFind.source === 'finder-reported'
                      ? `Good news: someone reported finding your "${topFind.lostItem.title}"`
                      : `Good news: your "${topFind.lostItem.title}" has ${
                          topFind.tier === 'very-likely' ? 'very likely' : 'likely'
                        } been found`}
                </p>
                <p className={styles.goodNewsText}>
                  {strongFinds.length > 1
                    ? 'Check each match and start a claim for the ones that are yours.'
                    : `${topFind.source === 'finder-reported' ? 'Finder report' : `${topFind.score}% match`}: "${topFind.foundItem.title}". ${
                        topFind.foundItem.heldAt === 'at-desk'
                          ? 'It is at the Security desk in the Admin building; bring your college ID.'
                          : 'Start a claim to arrange the handover with the finder.'
                      }`}
                </p>
              </div>
              <div className={styles.goodNewsActions}>
                {strongFinds.length === 1 &&
                  ['open', 'matched', 'claim-pending'].includes(topFind.foundItem.status) && (
                    <Button size="sm" variant="primary" to={`/items/${topFind.foundItem._id}/claim`}>
                      Claim it
                    </Button>
                  )}
                {activeTab !== 'matches' && (
                  <Button size="sm" onClick={() => handleTabChange('matches')}>
                    See matches
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className={styles.summaryBar}>
            <div className={styles.summaryStats}>
              <button
                type="button"
                className={`${styles.summaryStat} ${styles.statReports}`}
                onClick={() => handleTabChange('reports')}
              >
                <span className={styles.statIcon} aria-hidden="true">
                  <FileText size={18} />
                </span>
                <span className={styles.statCopy}>
                  <span className={styles.summaryNum}>
                    {myItems.loading ? '...' : openReportCount}
                  </span>
                  <span className={styles.summaryLabel}>My open reports</span>
                </span>
              </button>
              <button
                type="button"
                className={`${styles.summaryStat} ${styles.statMatches}`}
                onClick={() => handleTabChange('matches')}
              >
                <span className={styles.statIcon} aria-hidden="true">
                  <Compass size={18} />
                </span>
                <span className={styles.statCopy}>
                  <span className={styles.summaryNum}>
                    {myMatches.loading ? '...' : newMatchesCount}
                  </span>
                  <span className={styles.summaryLabel}>New matches</span>
                </span>
              </button>
              <button
                type="button"
                className={`${styles.summaryStat} ${styles.statClaims}`}
                onClick={() => handleTabChange(incomingPendingCount > 0 ? 'claims-incoming' : 'claims-mine')}
              >
                <span className={styles.statIcon} aria-hidden="true">
                  <ClipboardCheck size={18} />
                </span>
                <span className={styles.statCopy}>
                  <span className={styles.summaryNum}>
                    {myClaims.loading || incomingClaims.loading ? '...' : pendingClaimsCount}
                  </span>
                  <span className={styles.summaryLabel}>Pending claims</span>
                </span>
              </button>
            </div>
            <div className={styles.quickActions}>
              <Button size="sm" variant="primary" to="/report/lost">
                Report lost
              </Button>
              <Button size="sm" to="/report/found">
                Report found
              </Button>
            </div>
          </div>

          <Tabs tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />

          {activeTab === 'reports' && (
            <section aria-label="My reports">
              {myItems.loading ? (
                <ItemRowSkeleton count={4} />
              ) : myItems.error ? (
                <ErrorState message="Could not load your reports." onRetry={myItems.reload} />
              ) : myReportsList.length === 0 ? (
                <EmptyState
                  embedded
                  icon={FileText}
                  message="You have not posted any reports yet."
                  linkTo="/report/lost"
                  linkLabel="Report a lost item"
                />
              ) : (
                <ItemList items={myReportsList} />
              )}
            </section>
          )}

          {activeTab === 'matches' && (
            <section aria-label="Matches">
              {myMatches.loading ? (
                <MatchListSkeleton count={3} />
              ) : myMatches.error ? (
                <ErrorState message="Could not load matches." onRetry={myMatches.reload} />
              ) : (myMatches.data?.matches || []).length === 0 ? (
                <EmptyState
                  embedded
                  icon={Compass}
                  message="No suggested matches for your reports right now."
                  linkTo="/browse"
                  linkLabel="Browse all reports"
                />
              ) : (
                <div className={styles.matchList}>
                  {myMatches.data.matches.map((match) => {
                    const isUserLost = Boolean(
                      match.lostItem?.isOwner || myItemIdSet.has(match.lostItem?._id)
                    );
                    const userItem = isUserLost ? match.lostItem : match.foundItem;
                    const currentItemId = userItem?._id;
                    const belongsToLabel = userItem
                      ? `For your ${isUserLost ? 'lost' : 'found'} report: ${userItem.title} (${userItem.refCode})`
                      : '';
                    const canClaim = Boolean(
                      isUserLost &&
                        match.foundItem &&
                        ['open', 'matched', 'claim-pending'].includes(match.foundItem.status) &&
                        !match.foundItem.isOwner
                    );
                    return (
                      <MatchBreakdown
                        key={match._id}
                        match={match}
                        currentItemId={currentItemId}
                        belongsToLabel={belongsToLabel}
                        claimTo={canClaim ? `/items/${match.foundItem._id}/claim` : ''}
                        dismissing={dismissingId === match._id}
                        onDismiss={handleDismissMatch}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === 'claims-mine' && (
            <section aria-label="Claims I made">
              {myClaims.loading ? (
                <TableSkeleton rows={4} />
              ) : myClaims.error ? (
                <ErrorState message="Could not load your claims." onRetry={myClaims.reload} />
              ) : (myClaims.data?.claims || []).length === 0 ? (
                <EmptyState
                  embedded
                  icon={ClipboardCheck}
                  message="You have not submitted any claims."
                  linkTo="/browse?type=found"
                  linkLabel="Browse found items"
                />
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Status</th>
                        <th>Submitted</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myClaims.data.claims.map((claim) => (
                        <tr key={claim._id}>
                          <td>
                            <div className={styles.itemCell}>
                              <RefCode code={claim.item?.refCode} />
                              <span>{claim.item?.title || 'Found item'}</span>
                            </div>
                          </td>
                          <td>
                            <StatusLabel status={claim.status} />
                          </td>
                          <td className={styles.dateCell}>{formatDateTime(claim.createdAt)}</td>
                          <td>
                            <Link to={`/claims/${claim._id}`}>Open claim</Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'claims-incoming' && (
            <section aria-label="Claims on my items">
              {incomingClaims.loading ? (
                <TableSkeleton rows={4} />
              ) : incomingClaims.error ? (
                <ErrorState
                  message="Could not load incoming claims."
                  onRetry={incomingClaims.reload}
                />
              ) : (incomingClaims.data?.claims || []).length === 0 ? (
                <EmptyState
                  embedded
                  icon={Inbox}
                  message="No one has claimed any of your found items yet."
                  linkTo="/report/found"
                  linkLabel="Report a found item"
                />
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Claimant</th>
                        <th>Status</th>
                        <th>Submitted</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {incomingClaims.data.claims.map((claim) => (
                        <tr key={claim._id}>
                          <td>
                            <div className={styles.itemCell}>
                              <RefCode code={claim.item?.refCode} />
                              <span>{claim.item?.title || 'Found item'}</span>
                            </div>
                          </td>
                          <td>{claim.claimant?.name || 'User'}</td>
                          <td>
                            <StatusLabel status={claim.status} />
                          </td>
                          <td className={styles.dateCell}>{formatDateTime(claim.createdAt)}</td>
                          <td>
                            <Link to={`/claims/${claim._id}`}>Review claim</Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'notifications' && (
            <section aria-label="Notifications">
              {notificationsState.loading ? (
                <TableSkeleton rows={4} />
              ) : notificationsState.error ? (
                <ErrorState
                  message="Could not load notifications."
                  onRetry={notificationsState.reload}
                />
              ) : (notificationsState.data?.notifications || []).length === 0 ? (
                <EmptyState
                  embedded
                  icon={Bell}
                  message="No notifications yet."
                  linkTo="/browse"
                  linkLabel="Browse campus reports"
                />
              ) : (
                <ul className={styles.notifList}>
                  {notificationsState.data.notifications.map((n) => (
                    <li key={n._id} className={styles.notifRow}>
                      <div className={styles.notifText}>
                        {n.link ? <Link to={n.link}>{n.text}</Link> : <span>{n.text}</span>}
                      </div>
                      <span className={styles.notifDate}>{formatDateTime(n.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
