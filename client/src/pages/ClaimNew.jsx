import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createClaim } from '../api/claims.js';
import { getItem, getMyItems } from '../api/items.js';
import { ClaimForm } from '../components/claims/ClaimForm.jsx';
import { PageHero } from '../components/layout/PageHero.jsx';
import { ClaimSkeleton } from '../components/skeletons/ClaimSkeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { RefCode } from '../components/ui/RefCode.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import styles from './ClaimNew.module.css';

export function ClaimNew() {
  const { id } = useParams();
  const navigate = useNavigate();

  const itemState = useAsync(() => getItem(id), [id]);
  const myItemsState = useAsync(getMyItems, []);
  const item = itemState.data?.item || null;

  useDocumentTitle(item ? `Claim ${item.refCode}` : 'Start a claim');

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  if (itemState.loading) {
    return (
      <div className={styles.page}>
        <PageHero title="Start a claim" subtitle="Loading item details..." size="sm" />
        <div className={styles.container}>
          <div className={styles.card}>
            <ClaimSkeleton />
          </div>
        </div>
      </div>
    );
  }

  if (itemState.error) {
    if (itemState.error.status === 400 || itemState.error.status === 404) {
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
        <PageHero title="Start a claim" size="sm" />
        <div className={styles.container}>
          <ErrorState
            message={itemState.error.message || 'Could not load this item.'}
            onRetry={itemState.reload}
          />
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

  if (item.type !== 'found') {
    return (
      <div className={styles.page}>
        <PageHero title="Start a claim" size="sm" />
        <div className={styles.container}>
          <EmptyState
            message="Only found items can be claimed."
            linkTo={`/items/${item._id}`}
            linkLabel="Return to item"
          />
        </div>
      </div>
    );
  }

  if (item.isOwner) {
    return (
      <div className={styles.page}>
        <PageHero title="Start a claim" size="sm" />
        <div className={styles.container}>
          <EmptyState
            message="You cannot claim an item that you reported."
            linkTo={`/items/${item._id}`}
            linkLabel="Return to item"
          />
        </div>
      </div>
    );
  }

  const myLostItems = (myItemsState.data?.items || []).filter(
    (i) => i.type === 'lost' && ['open', 'matched'].includes(i.status)
  );

  async function handleSubmit(payload) {
    setSubmitting(true);
    setServerError('');
    try {
      const res = await createClaim({
        item: item._id,
        ...payload,
      });
      navigate(`/claims/${res.claim._id}`);
    } catch (err) {
      setServerError(err.message || 'Could not submit claim.');
      throw err;
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <PageHero
        eyebrow={
          <div className={styles.heroMetaRow}>
            <Link to={`/items/${item._id}`} className={styles.heroBack}>
              Back to {item.refCode}
            </Link>
            <RefCode code={item.refCode} size="lg" />
          </div>
        }
        title={`Claim ${item.title}`}
        subtitle="Describe identifying details before private verification notes are reviewed. Valid Atria college ID is required at pickup."
        size="sm"
      />

      <div className={styles.container}>
        <ClaimForm
          myLostItems={myLostItems}
          onSubmit={handleSubmit}
          submitting={submitting}
          serverError={serverError}
        />
      </div>
    </div>
  );
}
