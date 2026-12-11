import { Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getIncomingClaims } from '../api/claims.js';
import { getMyItems, listItems } from '../api/items.js';
import { getDemoMatch, getMyMatches } from '../api/matches.js';
import { getPublicStats } from '../api/meta.js';
import { ItemList } from '../components/items/ItemList.jsx';
import { MatchBreakdown } from '../components/items/MatchBreakdown.jsx';
import { HeroBlueprintScene } from '../components/layout/HeroBlueprintScene.jsx';
import { PageHero } from '../components/layout/PageHero.jsx';
import { ItemRowSkeleton } from '../components/skeletons/ItemRowSkeleton.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { RefCode } from '../components/ui/RefCode.jsx';
import { StatusLabel } from '../components/ui/StatusLabel.jsx';
import { useMeta } from '../context/MetaContext.jsx';
import { useAuth } from '../context/useAuth.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDate } from '../utils/format.js';
import styles from './Home.module.css';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const STATIC_EXAMPLE_MATCH = {
  score: 88,
  breakdown: { category: 30, text: 20, location: 15, date: 13, attributes: 10 },
  sharedWords: ['blue', 'milton', 'bottle', 'reading'],
  lostItem: {
    _id: '',
    refCode: 'EXAMPLE-1',
    title: 'Blue Milton steel water bottle',
    description: '1L insulated bottle with slight dent near the base.',
    zone: 'library',
    floor: '3',
    date: '2026-04-01T10:00:00.000Z',
  },
  foundItem: {
    _id: '',
    refCode: 'EXAMPLE-2',
    title: 'Blue Milton flask near reading desk',
    description: 'Insulated blue bottle found near 3rd floor reading area.',
    zone: 'library',
    floor: '3',
    date: '2026-04-01T14:00:00.000Z',
  },
};

function formatMonthYear(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function Home() {
  useDocumentTitle('Atria campus lost and found');
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { desk, formatLocation } = useMeta();
  const { user } = useAuth();
  const userId = user?._id || null;

  const recentFound = useAsync(() => listItems({ type: 'found', limit: 6, sort: 'newest' }), []);
  const demoMatchState = useAsync(getDemoMatch, []);
  const publicStats = useAsync(getPublicStats, []);
  const myActivityState = useAsync(
    () =>
      userId
        ? Promise.all([getMyItems(), getMyMatches(), getIncomingClaims()]).then(
            ([itemsRes, matchesRes, claimsRes]) => ({
              items: itemsRes?.items || [],
              matches: matchesRes?.matches || [],
              claims: claimsRes?.claims || [],
            })
          )
        : Promise.resolve({ items: [], matches: [], claims: [] }),
    [userId]
  );

  function handleSearch(e) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/browse?q=${encodeURIComponent(q)}` : '/browse');
  }

  const demoMatch = demoMatchState.data?.match || null;
  const activeMatch = demoMatch || STATIC_EXAMPLE_MATCH;
  const isLiveExample = Boolean(demoMatch);
  const stats = publicStats.data || null;

  const openReportsCount = (myActivityState.data?.items || []).filter((item) =>
    ['open', 'matched', 'claim-pending'].includes(item.status)
  ).length;
  const newMatchesCount = (myActivityState.data?.matches || []).length;
  const waitingClaimsCount = (myActivityState.data?.claims || []).filter(
    (claim) => claim.status === 'pending'
  ).length;

  return (
    <div className={styles.page}>
      <PageHero
        title="Lost something on campus?"
        subtitle="Search what has been handed in across Atria campus, or report it so the finder or owner can reach you."
        size="lg"
        aside={<HeroBlueprintScene />}
      >
        <div className={styles.heroActions}>
          <Button to="/report/lost" variant="primary">
            Report a lost item
          </Button>
          <Button to="/report/found" variant="secondary" className={styles.heroSecondaryBtn}>
            Report a found item
          </Button>
        </div>
      </PageHero>

      <div className={styles.container}>
        <section aria-label="Search reports" className={styles.floatingSearchCard}>
          <form onSubmit={handleSearch} className={styles.searchForm}>
            <label htmlFor="home-search" className="sr-only">
              Search lost and found reports
            </label>
            <div className={styles.searchWrap}>
              <Search size={20} strokeWidth={1.75} className={styles.searchIcon} aria-hidden="true" />
              <input
                id="home-search"
                type="search"
                placeholder="Search by item, brand, color, or campus location"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={styles.searchInput}
              />
            </div>
            <Button type="submit" variant="primary" className={styles.searchBtn}>
              Search reports
            </Button>
          </form>
        </section>

        {user && (
          <section aria-labelledby="your-activity-heading" className={styles.activityStrip}>
            <div className={styles.sectionHead}>
              <h2 id="your-activity-heading" className={styles.activityHeading}>
                Your activity
              </h2>
              <Link to="/me" className={styles.seeAll}>
                Open My activity
              </Link>
            </div>
            <div className={styles.activityLinks}>
              <Link to="/me?tab=reports" className={styles.activityStatLink}>
                <span className={styles.activityNum}>
                  {myActivityState.loading ? '...' : openReportsCount}
                </span>
                <span className={styles.activityLabel}>Open reports</span>
              </Link>
              <Link to="/me?tab=matches" className={styles.activityStatLink}>
                <span className={styles.activityNum}>
                  {myActivityState.loading ? '...' : newMatchesCount}
                </span>
                <span className={styles.activityLabel}>New matches</span>
              </Link>
              <Link to="/me?tab=claims-incoming" className={styles.activityStatLink}>
                <span className={styles.activityNum}>
                  {myActivityState.loading ? '...' : waitingClaimsCount}
                </span>
                <span className={styles.activityLabel}>Claims waiting on you</span>
              </Link>
            </div>
          </section>
        )}

        <section aria-labelledby="recent-heading" className={styles.card}>
          <div className={styles.sectionHead}>
            <h2 id="recent-heading" className={styles.sectionTitle}>
              Recently handed in
            </h2>
            <Link to="/browse?type=found" className={styles.seeAll}>
              See all found items
            </Link>
          </div>

          {recentFound.loading ? (
            <ItemRowSkeleton count={4} />
          ) : recentFound.error ? (
            <ErrorState
              message="Could not load recent found reports."
              onRetry={recentFound.reload}
            />
          ) : (recentFound.data?.items || []).length === 0 ? (
            <EmptyState
              embedded
              message="No found items reported yet."
              linkTo="/report/found"
              linkLabel="Report a found item"
            />
          ) : (
            <ItemList items={recentFound.data.items} />
          )}
        </section>

        <section aria-labelledby="matching-heading" className={styles.card}>
          <div className={styles.sectionHead}>
            <h2 id="matching-heading" className={styles.sectionTitle}>
              How matching works
            </h2>
            <span className={styles.caption}>
              {isLiveExample ? 'Live example from the CampusLost database' : 'Example'}
            </span>
          </div>

          <div className={styles.demoPair}>
            <article className={styles.demoCard}>
              <div className={styles.demoMeta}>
                <RefCode code={activeMatch.lostItem.refCode} />
                <StatusLabel status="lost" />
              </div>
              <h3 className={styles.demoItemTitle}>
                {isLiveExample ? (
                  <Link to={`/items/${activeMatch.lostItem._id}`}>
                    {activeMatch.lostItem.title}
                  </Link>
                ) : (
                  <span>{activeMatch.lostItem.title}</span>
                )}
              </h3>
              <p className={styles.demoDesc}>{activeMatch.lostItem.description}</p>
              <p className={styles.demoLoc}>
                {formatLocation(activeMatch.lostItem)} · {formatDate(activeMatch.lostItem.date)}
              </p>
            </article>

            <article className={styles.demoCard}>
              <div className={styles.demoMeta}>
                <RefCode code={activeMatch.foundItem.refCode} />
                <StatusLabel status="found" />
              </div>
              <h3 className={styles.demoItemTitle}>
                {isLiveExample ? (
                  <Link to={`/items/${activeMatch.foundItem._id}`}>
                    {activeMatch.foundItem.title}
                  </Link>
                ) : (
                  <span>{activeMatch.foundItem.title}</span>
                )}
              </h3>
              <p className={styles.demoDesc}>{activeMatch.foundItem.description}</p>
              <p className={styles.demoLoc}>
                {formatLocation(activeMatch.foundItem)} · {formatDate(activeMatch.foundItem.date)}
              </p>
            </article>
          </div>

          <MatchBreakdown match={activeMatch} heading="Match score" />

          <ol className={styles.steps}>
            <li>Report what you lost or found with its Atria campus location.</li>
            <li>Get matched automatically by category, description, location, and date.</li>
            <li>
              Claim it, then collect it from the finder, or from the Security desk in the Admin
              building for ID cards, wallets, phones, keys, and laptops. Bring your college ID.
            </li>
          </ol>
        </section>

        <div className={styles.sensitiveGrid}>
          <section aria-labelledby="desk-heading" className={styles.card}>
            <h2 id="desk-heading" className={styles.sectionTitle}>
              Found something sensitive?
            </h2>
            <p className={styles.deskLine}>
              <strong>{desk?.name || 'Security desk, Admin building'}</strong>
              {desk?.hours ? ` (${desk.hours})` : ''}.
            </p>
            <p className={styles.deskText}>
              Hand in ID cards, wallets, phones, keys, and laptops directly at the desk so staff can
              verify ownership and check college IDs at pickup.
            </p>
          </section>

          <section aria-labelledby="lost-desk-heading" className={styles.card}>
            <h2 id="lost-desk-heading" className={styles.sectionTitle}>
              Lost your ID card or wallet?
            </h2>
            <p className={styles.deskLine}>
              <strong>{desk?.name || 'Security desk, Admin building'}</strong>
            </p>
            <p className={styles.deskText}>
              Sensitive items are handed straight to the Security desk. Check there first,{' '}
              {desk?.hours || 'Mon to Sat, 9:00 to 17:00'}.
            </p>
          </section>
        </div>

        {stats && stats.returnedTotal > 0 && (
          <section aria-label="Campus return count" className={styles.statsCard}>
            <span className={styles.statsNum}>{stats.returnedTotal}</span>
            <p className={styles.statsText}>
              Item{stats.returnedTotal === 1 ? '' : 's'} returned to{' '}
              {stats.returnedTotal === 1 ? 'its owner' : 'their owners'}
              {stats.since ? <> since {formatMonthYear(stats.since)}</> : ''}
              .
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
