import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getAdminClaim } from '../api/admin.js';
import { addClaimMessage, completeClaim, decideClaim } from '../api/claims.js';
import { AdminPortalLayout } from '../components/layout/AdminPortalLayout.jsx';
import { ClaimStatusTimeline } from '../components/claims/ClaimStatusTimeline.jsx';
import { ClaimThread } from '../components/claims/ClaimThread.jsx';
import { ItemFacts } from '../components/items/ItemFacts.jsx';
import { PhotoFrame } from '../components/items/PhotoFrame.jsx';
import { ClaimSkeleton } from '../components/skeletons/ClaimSkeleton.jsx';
import { Button } from '../components/ui/Button.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { RefCode } from '../components/ui/RefCode.jsx';
import { StatusLabel } from '../components/ui/StatusLabel.jsx';
import { TextArea } from '../components/ui/TextArea.jsx';
import { useMeta } from '../context/MetaContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import styles from './AdminClaimReview.module.css';

export function AdminClaimReview() {
  const { id } = useParams();
  const { desk, formatLocation } = useMeta();

  const { data, setData, error, loading, reload } = useAsync(() => getAdminClaim(id), [id]);
  const claim = data?.claim || null;

  useDocumentTitle(claim?.item ? `Review ${claim.item.refCode}` : 'Admin claim review');

  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmState, setConfirmState] = useState({ open: false });
  const [busy, setBusy] = useState(false);

  if (loading) {
    return (
      <AdminPortalLayout activeSection="claims">
        <ClaimSkeleton />
      </AdminPortalLayout>
    );
  }

  if (error) {
    return (
      <AdminPortalLayout activeSection="claims">
        <ErrorState
          message={error.message || 'Could not load this claim.'}
          onRetry={reload}
        />
      </AdminPortalLayout>
    );
  }

  if (!claim) {
    return (
      <AdminPortalLayout activeSection="claims">
        <EmptyState
          message="This claim could not be found."
          linkTo="/admin?tab=claims"
          linkLabel="Back to Claims"
        />
      </AdminPortalLayout>
    );
  }

  const item = claim.item;
  const claimantWhere = claim.lostItem?.zone
    ? formatLocation(claim.lostItem)
    : claim.answers?.whereLost || 'Not specified';

  function openDecisionConfirm(decision) {
    if (decision === 'reject' && !note.trim()) {
      setNoteError('Enter a reason for rejecting (sent directly to the student).');
      return;
    }
    setNoteError('');
    setActionError('');
    setConfirmState({
      open: true,
      title: decision === 'approve' ? 'Approve claim' : 'Reject claim',
      message:
        decision === 'approve'
          ? `Approve this claim by ${claim.claimant?.name || 'the claimant'} for ${item?.refCode}?`
          : `Reject this claim and send your reason to ${claim.claimant?.name || 'the claimant'}?`,
      confirmLabel: decision === 'approve' ? 'Approve' : 'Reject',
      confirmVariant: decision === 'approve' ? 'primary' : 'danger',
      run: async () => {
        await decideClaim(claim._id, { decision, note: note.trim() });
        setNote('');
        await reload();
      },
    });
  }

  function openHandoverConfirm() {
    setActionError('');
    setConfirmState({
      open: true,
      title: 'Mark handed over',
      message: `Confirm that you verified ${claim.claimant?.name || 'the claimant'}'s college ID at ${desk?.name || 'the desk'} and handed over ${item?.refCode}.`,
      confirmLabel: 'Mark handed over',
      confirmVariant: 'primary',
      run: async () => {
        await completeClaim(claim._id);
        await reload();
      },
    });
  }

  async function handleConfirm() {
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

  async function handleSendMessage(body) {
    const res = await addClaimMessage(claim._id, body);
    setData((prev) =>
      prev ? { ...prev, claim: { ...prev.claim, messages: res.messages } } : prev
    );
  }

  return (
    <AdminPortalLayout activeSection="claims">
      <div className={styles.page}>
        <div className={styles.breadcrumb}>
          <Link to="/admin?tab=claims">Back to Claims</Link>
        </div>

      <div className={styles.header}>
        <div className={styles.tagRow}>
          {item && <RefCode code={item.refCode} size="lg" />}
          <StatusLabel status={claim.status} />
          {(item?.isSensitive || item?.heldAt === 'at-desk') && (
            <StatusLabel status="claim-pending" label="Needs admin" />
          )}
        </div>
        <h1 className={styles.heading}>Review claim for {item?.title || 'Found item'}</h1>
        <p className={styles.subhead}>
          Claimant: {claim.claimant?.name || 'User'} ({claim.claimant?.email || 'no email'})
          {claim.claimant?.usn ? ` / USN ${claim.claimant.usn}` : ''}
        </p>
      </div>

      <div className={styles.columns}>
        <section aria-label="Claimant submission" className={styles.column}>
          <h2 className={styles.colTitle}>Claimant answers</h2>
          <div className={styles.panel}>
            <dl className={styles.dl}>
              <div className={styles.dlRow}>
                <dt>Identifying details</dt>
                <dd>{claim.answers?.identifyingDetails}</dd>
              </div>
              <div className={styles.dlRow}>
                <dt>Where lost</dt>
                <dd>{claimantWhere}</dd>
              </div>
              <div className={styles.dlRow}>
                <dt>When lost</dt>
                <dd>{claim.answers?.whenLost}</dd>
              </div>
              {claim.lostItem && (
                <div className={styles.dlRow}>
                  <dt>Linked lost report</dt>
                  <dd>
                    <Link to={`/items/${claim.lostItem._id}`}>
                      {claim.lostItem.refCode} - {claim.lostItem.title}
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <h2 className={styles.colTitle}>Status history</h2>
          <ClaimStatusTimeline claim={claim} />
        </section>

        <section aria-label="Found item details" className={styles.column}>
          <h2 className={styles.colTitle}>Found item</h2>
          {item && (
            <>
              <p className={styles.locationLine}>
                Location: <strong>{formatLocation(item)}</strong>
              </p>

              <div className={styles.gallery}>
                {item.images?.length > 0 ? (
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

              <ItemFacts item={item} />

              <div className={styles.panel}>
                <h3 className={styles.subHeading}>Hidden verification detail</h3>
                <p className={styles.hiddenText}>
                  {item.hiddenDetail || 'No hidden detail was added by the finder.'}
                </p>
              </div>
            </>
          )}
        </section>
      </div>

      {(claim.status === 'pending' || claim.status === 'approved') && (
        <section aria-label="Admin decision" className={styles.decisionBox}>
          <h2 className={styles.colTitle}>Decision</h2>

          {actionError && (
            <div role="alert" className={styles.errorText}>
              {actionError}
            </div>
          )}

          {claim.status === 'pending' && (
            <>
              <TextArea
                label="Review note"
                required
                rows={3}
                maxLength={500}
                helper="Required before approving or rejecting."
                placeholder="Explain why the details match or do not match, or give pickup instructions."
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  if (noteError) setNoteError('');
                }}
                error={noteError}
              />
              <div className={styles.btnRow}>
                <Button variant="primary" onClick={() => openDecisionConfirm('approve')}>
                  Approve
                </Button>
                <Button variant="danger" onClick={() => openDecisionConfirm('reject')}>
                  Reject
                </Button>
              </div>
            </>
          )}

          {claim.status === 'approved' && (
            <div className={styles.handoverBlock}>
              <p className={styles.reminder}>
                Reminder: check the claimant's Atria college ID at{' '}
                {desk?.name || 'the Security desk, Admin building'} before handing over the item.
              </p>
              <div>
                <Button variant="primary" onClick={openHandoverConfirm}>
                  Mark handed over
                </Button>
              </div>
            </div>
          )}
        </section>
      )}

      <div className={styles.panel}>
        <ClaimThread
          messages={claim.messages || []}
          canReply={['pending', 'approved'].includes(claim.status)}
          onSendMessage={handleSendMessage}
        />
      </div>

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title || 'Confirm action'}
        message={confirmState.message || ''}
        confirmLabel={confirmState.confirmLabel || 'Confirm'}
        confirmVariant={confirmState.confirmVariant || 'primary'}
        busy={busy}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!busy) setConfirmState({ open: false });
        }}
      />
      </div>
    </AdminPortalLayout>
  );
}
