import { Lock } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { closeItem, flagItem, getItem } from '../api/items.js';
import { dismissMatch, getItemMatches } from '../api/matches.js';
import { ItemFacts } from '../components/items/ItemFacts.jsx';
import { MatchBreakdown } from '../components/items/MatchBreakdown.jsx';
import { PhotoFrame } from '../components/items/PhotoFrame.jsx';
import { PageHero } from '../components/layout/PageHero.jsx';
import { ItemDetailSkeleton } from '../components/skeletons/ItemDetailSkeleton.jsx';
import { MatchListSkeleton } from '../components/skeletons/MatchListSkeleton.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { RefCode } from '../components/ui/RefCode.jsx';
import { Select } from '../components/ui/Select.jsx';
import { TextArea } from '../components/ui/TextArea.jsx';
import { useAuth } from '../context/useAuth.js';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import styles from './ItemDetail.module.css';

export function ItemDetail() {
  const { id } = useParams();
  const { user } = useAuth();

  const { data, error, loading, reload } = useAsync(() => getItem(id), [id]);
  const item = data?.item || null;

  const isNotFound = !loading && (!item || error?.status === 400 || error?.status === 404);
  useDocumentTitle(
    isNotFound ? 'Report not found' : item ? `${item.refCode} ${item.title}` : 'Item details'
  );

  const isOwner = Boolean(item?.isOwner);
  const canViewMatches = Boolean(item && (isOwner || user?.role === 'admin'));

  const matchesState = useAsync(
    () => (canViewMatches ? getItemMatches(id) : Promise.resolve({ matches: [] })),
    [id, canViewMatches]
  );

  const [closing, setClosing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [dismissingId, setDismissingId] = useState('');

  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('spam');
  const [flagNote, setFlagNote] = useState('');
  const [flagging, setFlagging] = useState(false);
  const [flagSuccess, setFlagSuccess] = useState(false);
  const [flagError, setFlagError] = useState('');

  if (loading) {
    return (
      <div className={styles.page}>
        <PageHero title="Item details" subtitle="Loading report..." size="sm" />
        <div className={styles.container}>
          <div className={styles.card}>
            <ItemDetailSkeleton />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    if (error.status === 400 || error.status === 404) {
      return (
        <div className={styles.page}>
          <PageHero title="Report not found" size="sm" />
          <div className={styles.container}>
            <EmptyState
              message="This report doesn't exist or was removed."
              linkTo="/browse"
              linkLabel="Browse reports"
            />
          </div>
        </div>
      );
    }
    return (
      <div className={styles.page}>
        <PageHero title="Item details" size="sm" />
        <div className={styles.container}>
          <ErrorState message={error.message || 'Could not load this item.'} onRetry={reload} />
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className={styles.page}>
        <PageHero title="Report not found" size="sm" />
        <div className={styles.container}>
          <EmptyState
            message="This report doesn't exist or was removed."
            linkTo="/browse"
            linkLabel="Browse reports"
          />
        </div>
      </div>
    );
  }

  const activeStatuses = ['open', 'matched', 'claim-pending'];
  const isAvailable = activeStatuses.includes(item.status);

  const prefillParams = new URLSearchParams({
    category: item.category,
    zone: item.zone,
    forLost: item._id,
  });
  if (item.floor) prefillParams.set('floor', item.floor);

  async function handleCloseReport() {
    setClosing(true);
    setActionError('');
    try {
      await closeItem(item._id);
      await reload();
    } catch (err) {
      setActionError(err.message || 'Could not close this report.');
    } finally {
      setClosing(false);
    }
  }

  async function handleDismissMatch(matchId) {
    setDismissingId(matchId);
    try {
      await dismissMatch(matchId);
      await matchesState.reload();
    } catch (err) {
      setActionError(err.message || 'Could not dismiss match.');
    } finally {
      setDismissingId('');
    }
  }

  async function handleFlagSubmit(e) {
    e.preventDefault();
    setFlagging(true);
    setFlagError('');
    try {
      await flagItem(item._id, { reason: flagReason, note: flagNote });
      setFlagSuccess(true);
      setFlagOpen(false);
      setFlagNote('');
    } catch (err) {
      setFlagError(err.message || 'Could not submit flag.');
    } finally {
      setFlagging(false);
    }
  }

  return (
    <div className={styles.page}>
      <PageHero
        eyebrow={
          <div className={styles.heroMetaRow}>
            <Link to="/browse" className={styles.heroBack}>
              Browse reports
            </Link>
            <RefCode code={item.refCode} size="lg" />
          </div>
        }
        title={item.title}
        subtitle={item.reporter?.name ? `Reported by ${item.reporter.name}` : undefined}
        size="sm"
      />

      <div className={styles.container}>
        <div className={styles.card}>
          <div className={styles.grid}>
            <div className={styles.gallery}>
              {item.imagesHidden ? (
                <PhotoFrame category={item.category} imagesHidden size="full" />
              ) : item.images?.length > 0 ? (
                item.images.map((img, idx) => (
                  <PhotoFrame
                    key={img.path || idx}
                    src={img.path}
                    alt={img.alt || `Photo of ${item.title}`}
                    category={item.category}
                    size="full"
                  />
                ))
              ) : (
                <PhotoFrame category={item.category} size="full" />
              )}
            </div>

            <div className={styles.details}>
              {actionError && (
                <div role="alert" className={styles.errorText}>
                  {actionError}
                </div>
              )}

              <div className={styles.actions}>
                {item.type === 'found' && !isOwner && isAvailable && (
                  <Button variant="primary" to={`/items/${item._id}/claim`}>
                    Start a claim
                  </Button>
                )}

                {item.type === 'lost' && !isOwner && isAvailable && (
                  <Button variant="primary" to={`/report/found?${prefillParams.toString()}`}>
                    I found this
                  </Button>
                )}

                {isOwner && ['open', 'matched'].includes(item.status) && (
                  <Button variant="secondary" to={`/items/${item._id}/edit`}>
                    Edit report
                  </Button>
                )}

                {(isOwner || user?.role === 'admin') &&
                  ['open', 'matched', 'claim-pending'].includes(item.status) && (
                    <Button variant="secondary" disabled={closing} onClick={handleCloseReport}>
                      {closing ? 'Closing...' : 'Close report'}
                    </Button>
                  )}

                {user && !isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setFlagOpen((prev) => !prev);
                      setFlagSuccess(false);
                    }}
                    className={styles.flagLink}
                  >
                    {flagOpen ? 'Cancel flag' : 'Flag this report'}
                  </button>
                )}

                {!user && (
                  <Link to="/login" className={styles.flagLink}>
                    Log in to flag
                  </Link>
                )}
              </div>

              {flagSuccess && (
                <p className={styles.flagConfirmed}>Report flagged for admin review.</p>
              )}

              {flagOpen && (
                <form onSubmit={handleFlagSubmit} className={styles.flagForm}>
                  <Select
                    label="Reason"
                    value={flagReason}
                    onChange={(e) => setFlagReason(e.target.value)}
                  >
                    <option value="spam">Spam</option>
                    <option value="false-claim">False claim or misleading report</option>
                    <option value="inappropriate">Inappropriate content</option>
                    <option value="other">Other</option>
                  </Select>
                  <TextArea
                    label="Note"
                    rows={2}
                    maxLength={500}
                    placeholder="Optional details for the admin team"
                    value={flagNote}
                    onChange={(e) => setFlagNote(e.target.value)}
                  />
                  {flagError && <div role="alert" className={styles.errorText}>{flagError}</div>}
                  <div>
                    <Button type="submit" size="sm" variant="secondary" disabled={flagging}>
                      {flagging ? 'Sending...' : 'Submit flag'}
                    </Button>
                  </div>
                </form>
              )}

              {item.detailsHidden && (
                <div className={styles.securityNotice}>
                  <Lock
                    size={16}
                    strokeWidth={1.75}
                    className={styles.securityIcon}
                    aria-hidden="true"
                  />
                  <span>
                    Details hidden for security. Claim with proof of ownership at the Security desk.
                  </span>
                </div>
              )}

              <ItemFacts item={item} />

              {!item.detailsHidden && (
                <div className={styles.descBlock}>
                  <h2 className={styles.subHeading}>Description</h2>
                  <p className={styles.desc}>{item.description}</p>
                </div>
              )}

              {item.hiddenDetail && (
                <div className={styles.hiddenDetailBox}>
                  <h2 className={styles.subHeading}>Hidden verification detail</h2>
                  <p className={styles.hiddenText}>{item.hiddenDetail}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {canViewMatches && (
          <section aria-labelledby="matches-heading" className={styles.card}>
            <h2 id="matches-heading" className={styles.matchesTitle}>
              Possible matches
            </h2>
            {matchesState.loading ? (
              <MatchListSkeleton count={2} />
            ) : matchesState.error ? (
              <ErrorState message="Could not load matches." onRetry={matchesState.reload} />
            ) : (matchesState.data?.matches || []).length === 0 ? (
              <EmptyState
                embedded
                message="No automatic matches found for this report yet."
                linkTo="/browse"
                linkLabel="Browse other reports"
              />
            ) : (
              <div className={styles.matchesList}>
                {matchesState.data.matches.map((match) => (
                  <MatchBreakdown
                    key={match._id}
                    match={match}
                    currentItemId={item._id}
                    dismissing={dismissingId === match._id}
                    onDismiss={handleDismissMatch}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {!isOwner && isAvailable && (item.type === 'found' || item.type === 'lost') && (
        <div className={styles.stickyMobileBar}>
          {item.type === 'found' ? (
            <Button variant="primary" to={`/items/${item._id}/claim`}>
              Start a claim
            </Button>
          ) : (
            <Button variant="primary" to={`/report/found?${prefillParams.toString()}`}>
              I found this
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
