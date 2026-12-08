import { ExternalLink, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAdminClaim } from '../../api/admin.js';
import { decideClaim } from '../../api/claims.js';
import { useMeta } from '../../context/MetaContext.jsx';
import { useAsync } from '../../hooks/useAsync.js';
import { formatDate, formatDateTime } from '../../utils/format.js';
import { PhotoFrame } from '../items/PhotoFrame.jsx';
import { Button } from '../ui/Button.jsx';
import { RefCode } from '../ui/RefCode.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';
import { TextArea } from '../ui/TextArea.jsx';
import styles from './ClaimReviewModal.module.css';

export function ClaimReviewModal({ claimId, onClose, onUpdated, onHandoverItem }) {
  const dialogRef = useRef(null);
  const headingId = useId();
  const { formatLocation } = useMeta();

  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [confirmDecision, setConfirmDecision] = useState(null); // 'approve' | 'reject' | null
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const state = useAsync(
    () => (claimId ? getAdminClaim(claimId) : Promise.resolve(null)),
    [claimId]
  );

  const [prevClaimId, setPrevClaimId] = useState(claimId);
  if (claimId !== prevClaimId) {
    setPrevClaimId(claimId);
    setNote('');
    setNoteError('');
    setConfirmDecision(null);
    setActionError('');
  }

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (claimId && !el.open) {
      el.showModal();
    } else if (!claimId && el.open) {
      el.close();
    }
  }, [claimId]);

  const claim = state.data?.claim || null;
  const item = claim?.item || null;

  function requestDecision(decision) {
    setActionError('');
    if (decision === 'reject' && !note.trim()) {
      setNoteError('Enter a rejection reason to send to the student.');
      return;
    }
    setNoteError('');
    setConfirmDecision(decision);
  }

  async function executeDecision() {
    if (!confirmDecision || !claim) return;
    setBusy(true);
    setActionError('');
    try {
      await decideClaim(claim._id, {
        decision: confirmDecision,
        note: note.trim(),
      });
      setConfirmDecision(null);
      setNote('');
      await onUpdated?.(confirmDecision, claim);
      onClose();
    } catch (err) {
      setActionError(err.message || 'Could not save decision.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) onClose();
      }}
      className={styles.dialog}
    >
      <div className={styles.shell}>
        <header className={styles.head}>
          <div className={styles.headLeft}>
            {claim && (
              <div className={styles.tags}>
                {item?.refCode && <RefCode code={item.refCode} />}
                <StatusLabel status={claim.status} />
                {(item?.isSensitive || item?.heldAt === 'at-desk') && (
                  <StatusLabel status="claim-pending" label="Security desk" />
                )}
              </div>
            )}
            <h2 id={headingId} className={styles.title}>
              {item ? `Compare claim · ${item.title}` : 'Review claim'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close claim review"
            disabled={busy}
            onClick={onClose}
            className={styles.closeBtn}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        <div className={styles.body}>
          {state.loading ? (
            <p className={styles.mutedText}>Loading claim verification details...</p>
          ) : state.error ? (
            <div className={styles.errorBox}>
              <span>Could not load claim.</span>
              <Button size="sm" variant="secondary" onClick={state.reload}>
                Retry
              </Button>
            </div>
          ) : !claim ? null : (
            <>
              <div className={styles.compareGrid}>
                <section aria-label="Claimant proof" className={styles.compareCol}>
                  <h3 className={styles.colHeading}>Claimant proof</h3>
                  <div className={styles.metaLine}>
                    <strong>{claim.claimant?.name || 'Student'}</strong>
                    {claim.claimant?.usn ? ` · ${claim.claimant.usn}` : ''}
                    {claim.claimant?.email ? ` · ${claim.claimant.email}` : ''}
                  </div>

                  <dl className={styles.dl}>
                    <div className={styles.dlRow}>
                      <dt>Identifying details</dt>
                      <dd>{claim.answers?.identifyingDetails}</dd>
                    </div>
                    <div className={styles.dlRow}>
                      <dt>Where lost</dt>
                      <dd>
                        {claim.lostItem?.zone
                          ? formatLocation(claim.lostItem)
                          : claim.answers?.whereLost || 'Not specified'}
                      </dd>
                    </div>
                    <div className={styles.dlRow}>
                      <dt>When lost</dt>
                      <dd>{claim.answers?.whenLost}</dd>
                    </div>
                    <div className={styles.dlRow}>
                      <dt>Submitted</dt>
                      <dd>{formatDateTime(claim.createdAt)}</dd>
                    </div>
                  </dl>
                </section>

                <section aria-label="Finder hidden detail" className={styles.compareCol}>
                  <h3 className={styles.colHeading}>Finder hidden detail</h3>
                  <div className={styles.hiddenBox}>
                    <p className={styles.hiddenText}>
                      {item?.hiddenDetail || 'No hidden detail recorded by the finder.'}
                    </p>
                  </div>

                  {item && (
                    <div className={styles.itemSummary}>
                      <div className={styles.thumbRow}>
                        {item.images?.[0] ? (
                          <PhotoFrame
                            src={item.images[0].path}
                            alt={item.images[0].alt || item.title}
                            category={item.category}
                            size="thumb"
                          />
                        ) : (
                          <PhotoFrame category={item.category} size="thumb" />
                        )}
                        <div className={styles.itemFacts}>
                          <div className={styles.itemLoc}>{formatLocation(item)}</div>
                          <div className={styles.mutedText}>
                            Found {formatDate(item.date)}
                            {item.color ? ` · ${item.color}` : ''}
                            {item.brand ? ` · ${item.brand}` : ''}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {claim.reviewNote && (
                    <div className={styles.prevNote}>
                      <strong>Review note:</strong> {claim.reviewNote}
                    </div>
                  )}
                </section>
              </div>

              {actionError && (
                <div role="alert" className={styles.errorBox}>
                  {actionError}
                </div>
              )}

              {claim.status === 'pending' && (
                <div className={styles.decisionArea}>
                  <TextArea
                    label="Decision reason / note"
                    optional={confirmDecision !== 'reject'}
                    rows={2}
                    maxLength={500}
                    counter={`${note.length}/500`}
                    placeholder="Required when rejecting (sent directly to the student). Optional pickup note when approving."
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      if (noteError) setNoteError('');
                    }}
                    error={noteError}
                  />

                  {confirmDecision ? (
                    <div role="alertdialog" aria-label="Confirm claim decision" className={styles.confirmStrip}>
                      <span className={styles.confirmText}>
                        {confirmDecision === 'approve'
                          ? `Approve claim by ${claim.claimant?.name || 'the student'}?`
                          : `Reject claim and send this reason to ${claim.claimant?.name || 'the student'}?`}
                      </span>
                      <div className={styles.confirmBtns}>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => setConfirmDecision(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant={confirmDecision === 'approve' ? 'primary' : 'danger'}
                          disabled={busy}
                          onClick={executeDecision}
                        >
                          {busy
                            ? 'Saving...'
                            : confirmDecision === 'approve'
                            ? 'Confirm approve'
                            : 'Confirm reject'}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.actionBtns}>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() => requestDecision('reject')}
                      >
                        Reject claim
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={busy}
                        onClick={() => requestDecision('approve')}
                      >
                        Approve claim
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {claim && (
          <footer className={styles.foot}>
            <Link to={`/admin/claims/${claim._id}`} className={styles.fullLink} onClick={onClose}>
              <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Full claim & messages</span>
            </Link>
            {claim.status === 'approved' && item?.heldAt === 'at-desk' && item?.status !== 'returned' && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  onClose();
                  onHandoverItem?.(item);
                }}
              >
                Mark handed over
              </Button>
            )}
          </footer>
        )}
      </div>
    </dialog>
  );
}
