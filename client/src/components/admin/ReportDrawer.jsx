import { ExternalLink, Lock, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getAdminItem } from '../../api/admin.js';
import { useMeta } from '../../context/MetaContext.jsx';
import { useAsync } from '../../hooks/useAsync.js';
import { formatDate, formatDateTime } from '../../utils/format.js';
import { PhotoFrame } from '../items/PhotoFrame.jsx';
import { Button } from '../ui/Button.jsx';
import { RefCode } from '../ui/RefCode.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';
import { formatAuditActionLabel, formatAuditMetaDetail } from './auditLabels.js';
import styles from './ReportDrawer.module.css';

export function ReportDrawer({
  itemId,
  onClose,
  onMarkReturned,
  onCloseItem,
  onToggleHidden,
  onReviewClaim,
}) {
  const dialogRef = useRef(null);
  const headingId = useId();
  const { categoryLabel, formatLocation } = useMeta();

  const detailState = useAsync(
    () => (itemId ? getAdminItem(itemId) : Promise.resolve(null)),
    [itemId]
  );

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (itemId && !el.open) {
      el.showModal();
    } else if (!itemId && el.open) {
      el.close();
    }
  }, [itemId]);

  function handleCancel(e) {
    e.preventDefault();
    onClose();
  }

  function handleBackdropClick(e) {
    if (e.target === dialogRef.current) {
      onClose();
    }
  }

  const item = detailState.data?.item;
  const matches = detailState.data?.matches || [];
  const claims = detailState.data?.claims || [];
  const history = detailState.data?.history || [];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className={styles.drawer}
    >
      <div className={styles.shell}>
        <header className={styles.head}>
          <div className={styles.headLeft}>
            {item && (
              <div className={styles.tagRow}>
                <RefCode code={item.refCode} />
                <StatusLabel status={item.type} />
                <StatusLabel status={item.status} />
                {item.isHidden && <span className={styles.hiddenBadge}>Hidden</span>}
              </div>
            )}
            <h2 id={headingId} className={styles.title}>
              {item ? item.title : 'Report details'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close details panel"
            onClick={onClose}
            className={styles.closeBtn}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        <div className={styles.body}>
          {detailState.loading ? (
            <p className={styles.mutedText}>Loading report details...</p>
          ) : detailState.error ? (
            <div className={styles.errorBox}>
              <span>Could not load full details.</span>
              <Button size="sm" variant="secondary" onClick={detailState.reload}>
                Retry
              </Button>
            </div>
          ) : !item ? null : (
            <>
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

              <section aria-label="Item facts" className={styles.section}>
                <h3 className={styles.secTitle}>Details</h3>
                <dl className={styles.dl}>
                  <div className={styles.dlRow}>
                    <dt>Category</dt>
                    <dd>
                      {categoryLabel(item.category)}
                      {item.isSensitive && (
                        <span className={styles.lockTag}>
                          <Lock size={12} strokeWidth={2} aria-hidden="true" />
                          <span>Sensitive</span>
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className={styles.dlRow}>
                    <dt>Location</dt>
                    <dd>{formatLocation(item)}</dd>
                  </div>
                  {item.locationDetail && item.zone !== 'other' && (
                    <div className={styles.dlRow}>
                      <dt>Location note</dt>
                      <dd>{item.locationDetail}</dd>
                    </div>
                  )}
                  <div className={styles.dlRow}>
                    <dt>Date</dt>
                    <dd>{formatDate(item.date)}</dd>
                  </div>
                  {(item.color || item.brand) && (
                    <div className={styles.dlRow}>
                      <dt>Color / Brand</dt>
                      <dd>{[item.color, item.brand].filter(Boolean).join(' · ')}</dd>
                    </div>
                  )}
                  {item.type === 'found' && (
                    <div className={styles.dlRow}>
                      <dt>Custody</dt>
                      <dd>{item.heldAt === 'at-desk' ? 'Security desk' : 'With finder'}</dd>
                    </div>
                  )}
                  <div className={styles.dlRow}>
                    <dt>Reporter</dt>
                    <dd>
                      {item.reporter?.name || 'User'}
                      {item.reporter?.email ? ` (${item.reporter.email})` : ''}
                    </dd>
                  </div>
                </dl>
                <p className={styles.desc}>{item.description}</p>
              </section>

              {item.type === 'found' && (
                <section aria-label="Hidden verification detail" className={styles.hiddenBox}>
                  <h3 className={styles.secTitle}>Finder hidden detail</h3>
                  <p className={styles.hiddenCopy}>
                    {item.hiddenDetail || 'No hidden verification note entered.'}
                  </p>
                </section>
              )}

              {item.handover?.handedOverAt && (
                <section aria-label="Handover record" className={styles.hiddenBox}>
                  <h3 className={styles.secTitle}>Desk handover record</h3>
                  <p className={styles.hiddenCopy}>
                    Collector USN: <strong>{item.handover.collectorUsn}</strong> (College ID verified)
                    <br />
                    Handed over by {item.handover.handedOverBy?.name || 'Admin'} on{' '}
                    {formatDateTime(item.handover.handedOverAt)}
                  </p>
                </section>
              )}

              <section aria-label="Matches" className={styles.section}>
                <h3 className={styles.secTitle}>Matches ({matches.length})</h3>
                {matches.length === 0 ? (
                  <p className={styles.mutedText}>No suggested matches recorded.</p>
                ) : (
                  <ul className={styles.compactList}>
                    {matches.map((m) => {
                      const other =
                        item.type === 'lost' ? m.foundItem : m.lostItem;
                      return (
                        <li key={m._id} className={styles.compactRow}>
                          <div>
                            <RefCode code={other?.refCode} />{' '}
                            <Link to={`/items/${other?._id}`}>{other?.title || 'Report'}</Link>
                          </div>
                          <span
                            className={styles.scoreBadge}
                            title={
                              typeof m.privateScore === 'number'
                                ? `${m.privateScore}% when the finder's private notes are included`
                                : undefined
                            }
                          >
                            {m.score}%
                            {typeof m.privateScore === 'number' && m.privateScore !== m.score
                              ? ` (private ${m.privateScore}%)`
                              : ''}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section aria-label="Claims" className={styles.section}>
                <h3 className={styles.secTitle}>Claims ({claims.length})</h3>
                {claims.length === 0 ? (
                  <p className={styles.mutedText}>No claims filed on this report.</p>
                ) : (
                  <ul className={styles.compactList}>
                    {claims.map((c) => (
                      <li key={c._id} className={styles.compactRow}>
                        <div>
                          <strong>{c.claimant?.name || 'Student'}</strong>{' '}
                          <span className={styles.mutedText}>({c.claimant?.usn || c.claimant?.email})</span>
                        </div>
                        <div className={styles.claimRight}>
                          <StatusLabel status={c.status} />
                          {onReviewClaim && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => onReviewClaim(c._id)}
                            >
                              Review
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-label="Audit history" className={styles.section}>
                <h3 className={styles.secTitle}>History</h3>
                {history.length === 0 ? (
                  <p className={styles.mutedText}>No admin actions logged yet.</p>
                ) : (
                  <ul className={styles.compactList}>
                    {history.map((log) => {
                      const detail = formatAuditMetaDetail(log);
                      return (
                        <li key={log._id} className={styles.historyRow}>
                          <div>
                            <strong>{formatAuditActionLabel(log.action)}</strong> by{' '}
                            {log.actor?.name || 'Admin'}
                            {detail ? ` · ${detail}` : ''}
                          </div>
                          <span className={styles.mutedText}>{formatDateTime(log.createdAt)}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>

        {item && (
          <footer className={styles.foot}>
            <Link to={`/items/${item._id}`} className={styles.publicLink}>
              <ExternalLink size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Public page</span>
            </Link>
            <div className={styles.footActions}>
              <Button size="sm" variant="ghost" onClick={() => onToggleHidden(item)}>
                {item.isHidden ? 'Unhide' : 'Hide'}
              </Button>
              {item.status !== 'closed' && item.status !== 'returned' && (
                <Button size="sm" variant="danger" onClick={() => onCloseItem(item)}>
                  Close
                </Button>
              )}
              {item.status !== 'returned' && (
                <Button size="sm" variant="primary" onClick={() => onMarkReturned(item)}>
                  Mark returned
                </Button>
              )}
            </div>
          </footer>
        )}
      </div>
    </dialog>
  );
}
