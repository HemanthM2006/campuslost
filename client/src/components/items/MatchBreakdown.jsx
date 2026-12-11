import { Link } from 'react-router-dom';
import { useMeta } from '../../context/MetaContext.jsx';
import { formatDate } from '../../utils/format.js';
import { Button } from '../ui/Button.jsx';
import { RefCode } from '../ui/RefCode.jsx';
import styles from './MatchBreakdown.module.css';

const NEGATIVE_REASON = /differ/i;

const PARTS = [
  { key: 'category', label: 'Category', max: 30 },
  { key: 'text', label: 'Text', max: 25 },
  { key: 'location', label: 'Location', max: 20 },
  { key: 'date', label: 'Date', max: 15 },
  { key: 'attributes', label: 'Attributes', max: 10 },
];

const TIER_LABEL = {
  'very-likely': 'Very likely a match',
  likely: 'Likely a match',
  possible: 'Possible match',
};

function tierOf(match) {
  if (match.tier) return match.tier;
  if (match.score >= 85) return 'very-likely';
  if (match.score >= 65) return 'likely';
  return 'possible';
}

export function MatchBreakdown({
  match,
  currentItemId,
  heading = '',
  belongsToLabel = '',
  claimTo = '',
  onDismiss,
  dismissing = false,
}) {
  const { formatLocation, zoneLabel, isAdjacent } = useMeta();

  const lost = match.lostItem;
  const found = match.foundItem;
  if (!lost || !found) return null;

  const otherItem = currentItemId && lost._id === currentItemId ? found : lost;

  function buildSummarySentence() {
    const sentences = ['Same category.'];

    const lostLoc = formatLocation(lost);
    const foundLoc = formatLocation(found);
    if (lost.zone === found.zone && lost.zone !== 'other') {
      if (lost.floor && found.floor && lost.floor === found.floor) {
        sentences.push(`Both in ${lostLoc}.`);
      } else {
        sentences.push(`Both in ${zoneLabel(lost.zone)}.`);
      }
    } else if (isAdjacent(lost.zone, found.zone)) {
      sentences.push(`${zoneLabel(lost.zone)} is next to ${zoneLabel(found.zone)}.`);
    } else if (lostLoc && foundLoc) {
      sentences.push(`${lostLoc} and ${foundLoc}.`);
    }

    const diffMs = Math.abs(new Date(found.date).getTime() - new Date(lost.date).getTime());
    const diffDays = Math.round(diffMs / (24 * 60 * 60 * 1000));
    if (diffDays === 0) {
      sentences.push('Same day.');
    } else if (diffDays === 1) {
      sentences.push('1 day apart.');
    } else {
      sentences.push(`${diffDays} days apart.`);
    }

    const visibleSharedWords = (match.sharedWords || [])
      .filter((w) => w.length >= 3 && !/^\d+(st|nd|rd|th)$/i.test(w))
      .slice(0, 6);
    if (visibleSharedWords.length > 0) {
      sentences.push(`Shared words: ${visibleSharedWords.join(', ')}.`);
    }

    return sentences.join(' ');
  }

  const isFinderReported =
    match.source === 'finder-reported' && (!currentItemId || lost._id === currentItemId);
  const tier = tierOf(match);
  const isLearned = match.engine === 'ml';
  const reasons = Array.isArray(match.reasons) ? match.reasons : [];

  const bars = (
    <div className={styles.bars}>
      {PARTS.map((part) => {
        const val = match.breakdown?.[part.key] ?? 0;
        const pct = Math.min(100, Math.max(0, Math.round((val / part.max) * 100)));
        return (
          <div key={part.key} className={styles.barRow}>
            <span className={styles.barLabel}>{part.label}</span>
            <div className={styles.track} aria-hidden="true">
              <div className={styles.fill} style={{ width: `${pct}%` }} />
            </div>
            <span className={styles.barValue}>
              {Math.round(val)}/{part.max}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          {heading ? (
            <h3 className={styles.headingLabel}>{heading}</h3>
          ) : (
            <>
              <RefCode code={otherItem.refCode} />
              <Link to={`/items/${otherItem._id}`} className={styles.itemLink}>
                {otherItem.title}
              </Link>
            </>
          )}
        </div>
        {isFinderReported ? (
          <span className={styles.reportedBadge}>Reported by the finder</span>
        ) : (
          <div className={styles.scoreBox}>
            <span className={styles.scoreNum}>{match.score}%</span>
            <span className={styles.scoreMax}> match</span>
          </div>
        )}
      </div>

      {belongsToLabel && <p className={styles.belongsTo}>{belongsToLabel}</p>}

      {!isFinderReported && (
        <>
          <div className={styles.tierRow}>
            <span className={`${styles.tier} ${styles[`tier-${tier}`]}`}>{TIER_LABEL[tier]}</span>
            {isLearned && <span className={styles.engineNote}>Confidence from the CampusLost match model</span>}
          </div>

          {reasons.length > 0 ? (
            <ul className={styles.reasons} aria-label="Why this matched">
              {reasons.map((r) => (
                <li key={r} className={NEGATIVE_REASON.test(r) ? styles.reasonAgainst : styles.reason}>
                  {r}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.sentence}>{buildSummarySentence()}</p>
          )}

          {typeof match.privateScore === 'number' && (
            <p className={styles.privateNote}>
              Admin only: {match.privateScore}% when the finder&apos;s private notes are included.
            </p>
          )}

          {isLearned ? (
            <details className={styles.details}>
              <summary>Rule-based checks</summary>
              {bars}
            </details>
          ) : (
            bars
          )}
        </>
      )}

      <div className={styles.footer}>
        <span className={styles.meta}>
          {formatLocation(otherItem)} / <span className="mono">{formatDate(otherItem.date)}</span>
        </span>
        <div className={styles.actions}>
          {claimTo && (
            <Button size="sm" variant="primary" to={claimTo}>
              Claim this
            </Button>
          )}
          <Button size="sm" to={`/items/${otherItem._id}`}>
            View item
          </Button>
          {onDismiss && (
            <Button
              size="sm"
              variant="ghost"
              disabled={dismissing}
              onClick={() => onDismiss(match._id)}
            >
              {dismissing ? 'Dismissing...' : 'Dismiss'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
