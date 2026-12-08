import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listItems } from '../api/items.js';
import { ItemCard } from '../components/items/ItemCard.jsx';
import { ItemList } from '../components/items/ItemList.jsx';
import { PageHero } from '../components/layout/PageHero.jsx';
import { ItemCardSkeleton } from '../components/skeletons/ItemCardSkeleton.jsx';
import { ItemRowSkeleton } from '../components/skeletons/ItemRowSkeleton.jsx';
import { Button } from '../components/ui/Button.jsx';
import { DateField } from '../components/ui/DateField.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { Pagination } from '../components/ui/Pagination.jsx';
import { Select } from '../components/ui/Select.jsx';
import { useMeta } from '../context/MetaContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { todayInputMax } from '../utils/format.js';
import styles from './Browse.module.css';

const TYPE_TABS = [
  { value: '', label: 'All' },
  { value: 'lost', label: 'Lost' },
  { value: 'found', label: 'Found' },
];

export function Browse() {
  useDocumentTitle('Browse reports');
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, zones, desk, categoryLabel, zoneLabel } = useMeta();
  const resultsRef = useRef(null);
  const searchInputRef = useRef(null);
  const filterToggleRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const tabRefs = useRef([]);

  const rawType = searchParams.get('type') || '';
  const type = rawType === 'lost' || rawType === 'found' ? rawType : '';
  const category = searchParams.get('category') || '';
  const zone = searchParams.get('zone') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const urlQ = searchParams.get('q') || '';
  const sort = searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(urlQ);
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  const [filtersOpen, setFiltersOpen] = useState(false);

  if (urlQ !== prevUrlQ) {
    setPrevUrlQ(urlQ);
    setSearchInput(urlQ);
  }

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    function handleShortcut(e) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  function updateParam(key, value, { replace = false } = {}) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
        if (key !== 'page') {
          next.delete('page');
        }
        return next;
      },
      { replace }
    );
  }

  function handleSearchChange(nextValue) {
    setSearchInput(nextValue);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      updateParam('q', nextValue.trim(), { replace: true });
    }, 300);
  }

  function clearSearch() {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setSearchInput('');
    updateParam('q', '', { replace: true });
    searchInputRef.current?.focus();
  }

  function clearFilters() {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  }

  const maxToday = todayInputMax();
  const dateRangeInvalid = Boolean(from && to && from > to);

  const { data, error, loading, reload } = useAsync(
    () => {
      if (dateRangeInvalid) {
        return Promise.resolve({ items: [], total: 0, page: 1, pages: 1 });
      }
      return listItems({
        type,
        category,
        zone,
        from,
        to,
        q: urlQ,
        sort,
        page,
        limit: 12,
      });
    },
    [type, category, zone, from, to, urlQ, sort, page, dateRangeInvalid]
  );

  const { standardCategories, sensitiveCategories } = useMemo(() => {
    const standard = [];
    const sensitive = [];
    for (const c of categories) {
      if (c.sensitive) sensitive.push(c);
      else standard.push(c);
    }
    return { standardCategories: standard, sensitiveCategories: sensitive };
  }, [categories]);

  const { indoorZones, outdoorZones, otherZone } = useMemo(() => {
    const indoor = [];
    const outdoor = [];
    let other = null;
    for (const z of zones) {
      if (z.id === 'other') other = z;
      else if (z.indoor) indoor.push(z);
      else outdoor.push(z);
    }
    return { indoorZones: indoor, outdoorZones: outdoor, otherZone: other };
  }, [zones]);

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const pages = data?.pages ?? 1;

  const panelFilterCount =
    [category, zone, from, to].filter(Boolean).length + (sort !== 'newest' ? 1 : 0);

  const activeChips = [];
  if (type) activeChips.push({ key: 'type', label: `Type: ${type === 'lost' ? 'Lost' : 'Found'}` });
  if (category) activeChips.push({ key: 'category', label: categoryLabel(category) });
  if (zone) activeChips.push({ key: 'zone', label: zoneLabel(zone) });
  if (from) activeChips.push({ key: 'from', label: `From ${from}` });
  if (to) activeChips.push({ key: 'to', label: `To ${to}` });
  if (sort !== 'newest') activeChips.push({ key: 'sort', label: 'Oldest first' });
  if (urlQ) activeChips.push({ key: 'q', label: `"${urlQ}"` });

  function handlePageChange(nextPage) {
    updateParam('page', String(nextPage));
    resultsRef.current?.scrollIntoView({ behavior: 'auto' });
  }

  function renderCountLine() {
    if (dateRangeInvalid) {
      return 'Adjust the date range to see matching reports.';
    }
    if (loading && !data) {
      return 'Loading reports...';
    }
    if (error) {
      return 'Results unavailable.';
    }
    const scopeLabel = type ? `${type} ` : '';
    const querySuffix = urlQ ? ` matching "${urlQ}"` : '';
    return (
      <>
        <span className="mono">{total}</span> {scopeLabel}report{total === 1 ? '' : 's'}
        {querySuffix}
        {loading ? ' · Updating...' : ''}
      </>
    );
  }

  const outOfRangePage = !loading && !error && items.length === 0 && total > 0 && page > pages;

  return (
    <div className={styles.page}>
      <PageHero
        title="Browse reports"
        subtitle="Active lost and found items on campus. Filing a report also checks automatic matches."
        size="sm"
      />

      <div className={styles.container}>
        <section aria-label="Search and filter reports" className={styles.floatingPanel}>
          <div className={styles.topRow}>
            <div className={styles.searchWrap}>
              <label htmlFor="browse-search" className="sr-only">
                Search reports
              </label>
              <Search size={20} strokeWidth={1.75} className={styles.searchIcon} aria-hidden="true" />
              <input
                ref={searchInputRef}
                id="browse-search"
                type="search"
                placeholder="Search by item, color, brand, or landmark (press /)"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
                className={styles.searchInput}
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={clearSearch}
                  className={styles.searchClear}
                >
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className={styles.controlsRight}>
              <div role="tablist" aria-label="Filter by report type" className={styles.tabs}>
                {TYPE_TABS.map((tab, idx) => {
                  const isActive = type === tab.value;
                  return (
                    <button
                      key={tab.value || 'all'}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      type="button"
                      role="tab"
                      tabIndex={isActive ? 0 : -1}
                      aria-selected={isActive}
                      aria-controls="browse-results-panel"
                      onClick={() => updateParam('type', tab.value)}
                      onKeyDown={(e) => {
                        let nextIdx = null;
                        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TYPE_TABS.length;
                        else if (e.key === 'ArrowLeft')
                          nextIdx = (idx - 1 + TYPE_TABS.length) % TYPE_TABS.length;
                        else if (e.key === 'Home') nextIdx = 0;
                        else if (e.key === 'End') nextIdx = TYPE_TABS.length - 1;
                        if (nextIdx !== null) {
                          e.preventDefault();
                          updateParam('type', TYPE_TABS[nextIdx].value);
                          tabRefs.current[nextIdx]?.focus();
                        }
                      }}
                      className={`${styles.tab} ${isActive ? styles.tabActive : ''}`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                ref={filterToggleRef}
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="browse-filters-panel"
                onClick={() => setFiltersOpen((prev) => !prev)}
                className={`${styles.filterToggle} ${filtersOpen ? styles.filterToggleOpen : ''}`}
              >
                <SlidersHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>Filters{panelFilterCount > 0 ? ` (${panelFilterCount})` : ''}</span>
              </button>
            </div>
          </div>

          {filtersOpen && (
            <div
              id="browse-filters-panel"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setFiltersOpen(false);
                  filterToggleRef.current?.focus();
                }
              }}
              className={styles.filterPanel}
            >
              <div className={styles.filterGrid}>
                <Select
                  label="Category"
                  value={category}
                  onChange={(e) => updateParam('category', e.target.value)}
                >
                  <option value="">All categories</option>
                  <optgroup label="Standard items">
                    {standardCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Sensitive items (Security desk custody)">
                    {sensitiveCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </optgroup>
                </Select>

                <Select
                  label="Campus location"
                  value={zone}
                  onChange={(e) => updateParam('zone', e.target.value)}
                >
                  <option value="">All locations</option>
                  <optgroup label="Indoor buildings">
                    {indoorZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Gates &amp; grounds">
                    {outdoorZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.label}
                      </option>
                    ))}
                  </optgroup>
                  {otherZone && <option value={otherZone.id}>{otherZone.label}</option>}
                </Select>

                <DateField
                  label="From date"
                  helper="Lost or found date"
                  value={from}
                  max={to && to <= maxToday ? to : maxToday}
                  error={dateRangeInvalid ? 'From date must be before To date' : ''}
                  onChange={(e) => updateParam('from', e.target.value)}
                />

                <DateField
                  label="To date"
                  helper="Up to today"
                  value={to}
                  min={from || undefined}
                  max={maxToday}
                  onChange={(e) => updateParam('to', e.target.value)}
                />

                <Select
                  label="Sort order"
                  value={sort}
                  onChange={(e) => updateParam('sort', e.target.value === 'oldest' ? 'oldest' : '')}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </Select>
              </div>

              <div className={styles.filterFooter}>
                {activeChips.length > 0 ? (
                  <button type="button" onClick={clearFilters} className={styles.resetBtn}>
                    Reset all filters
                  </button>
                ) : (
                  <span />
                )}
                <Button size="sm" variant="primary" onClick={() => setFiltersOpen(false)}>
                  {loading && !data
                    ? 'View results'
                    : `Show ${total} report${total === 1 ? '' : 's'}`}
                </Button>
              </div>
            </div>
          )}

          {activeChips.length > 0 && (
            <div role="region" aria-label="Active filters" className={styles.chipsRow}>
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  aria-label={`Remove filter: ${chip.label}`}
                  onClick={() => {
                    if (chip.key === 'q') clearSearch();
                    else updateParam(chip.key, '');
                  }}
                  className={styles.chip}
                >
                  <span className={styles.chipText}>{chip.label}</span>
                  <X size={14} strokeWidth={1.75} className={styles.chipIcon} aria-hidden="true" />
                </button>
              ))}
              {activeChips.length >= 2 && (
                <button type="button" onClick={clearFilters} className={styles.clearAllChip}>
                  Clear all
                </button>
              )}
            </div>
          )}
        </section>

        <section
          id="browse-results-panel"
          ref={resultsRef}
          role="tabpanel"
          aria-label="Results"
          className={styles.results}
        >
          <h2 className="sr-only">Matching reports</h2>

          <p aria-live="polite" className={styles.countLine}>
            {renderCountLine()}
          </p>

          {loading && !data ? (
            <>
              <div className={styles.desktopSkeletons}>
                <ItemCardSkeleton count={12} />
              </div>
              <div className={styles.mobileListCard}>
                <ItemRowSkeleton count={6} />
              </div>
            </>
          ) : error ? (
            <ErrorState
              message={`Could not load reports. Try again or visit ${desk?.name || 'the Security desk, Admin building'} (${desk?.hours || 'Mon-Sat, 9:00-17:00'}).`}
              onRetry={reload}
            />
          ) : dateRangeInvalid ? (
            <EmptyState
              message="From date must be before To date to show matching reports."
              onAction={() => {
                updateParam('from', '');
                updateParam('to', '');
              }}
              actionLabel="Reset dates"
            />
          ) : outOfRangePage ? (
            <EmptyState
              message={`Page ${page} is past the end of these ${total} reports.`}
              onAction={() => handlePageChange(1)}
              actionLabel="Go to page 1"
            />
          ) : items.length === 0 && activeChips.length > 0 ? (
            <EmptyState
              message="No reports match your current filters."
              onAction={clearFilters}
              actionLabel="Clear all filters"
            />
          ) : items.length === 0 ? (
            <EmptyState
              message="No active reports yet."
              linkTo={type === 'found' ? '/report/found' : '/report/lost'}
              linkLabel={type === 'found' ? 'Report a found item' : 'Report a lost item'}
            />
          ) : (
            <>
              <div className={`${styles.grid} ${loading ? styles.gridUpdating : ''}`}>
                {items.map((item) => (
                  <ItemCard key={item._id} item={item} />
                ))}
              </div>

              <div className={`${styles.mobileListCard} ${loading ? styles.gridUpdating : ''}`}>
                <ItemList items={items} />
              </div>

              <Pagination page={page} pages={pages} onPageChange={handlePageChange} />

              <div className={styles.bottomCard}>
                <p className={styles.bottomPrompt}>
                  Not listed? <Link to="/report/lost">Report a lost item</Link> or{' '}
                  <Link to="/report/found">report a found item</Link>. Sensitive items are held at{' '}
                  {desk?.name || 'Security desk, Admin building'} ({desk?.hours || 'Mon-Sat, 9:00-17:00'}).
                </p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
