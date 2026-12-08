import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMeta } from '../../context/MetaContext.jsx';
import { formatRelativeDays } from '../../utils/format.js';
import { MapBackdrop } from '../ui/MapBackdrop.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';
import { CategoryIcon, getCategoryTint } from './categoryVisuals.jsx';
import styles from './ItemCard.module.css';

export function ItemCard({ item, index = 0 }) {
  const { formatLocation } = useMeta();
  const sensitive = Boolean(item.isSensitive || item.imagesHidden || item.detailsHidden);
  const photo = !sensitive ? item.images?.[0] : null;
  const tint = getCategoryTint(item.category, sensitive);
  const locationText = formatLocation(item);
  const metaText = `${locationText} · ${formatRelativeDays(item.date)}`;
  const showStatus = item.status === 'matched' || item.status === 'claim-pending';
  const shouldAnimate = index < 12;

  return (
    <Link
      to={`/items/${item._id}`}
      className={`${styles.card} ${shouldAnimate ? styles.cardAnimated : ''}`}
      style={shouldAnimate ? { '--stagger-delay': `${index * 40}ms` } : undefined}
    >
      <div className={`${styles.media} ${!photo ? styles[`tint_${tint}`] : ''}`}>
        {photo ? (
          <img
            src={photo.path}
            alt=""
            width={450}
            height={300}
            loading="lazy"
            className={styles.img}
          />
        ) : (
          <>
            <MapBackdrop variant="card" animated={false} showPins={false} />
            <div className={styles.iconWrap}>
              <CategoryIcon category={item.category} size={40} />
            </div>
          </>
        )}

        <span className={styles.typeOverlay}>
          <StatusLabel status={item.type} variant="solid" />
        </span>

        {sensitive && (
          <span className={styles.lockBadge} title="Photo hidden to protect owner">
            <Lock size={12} strokeWidth={2} aria-hidden="true" />
            <span>Photo hidden</span>
          </span>
        )}
      </div>

      <div className={styles.body}>
        <h3 className={styles.title}>{item.title}</h3>
        <div className={styles.metaGroup}>
          <p className={styles.meta} title={metaText}>
            {metaText}
          </p>
          {showStatus && (
            <div className={styles.statusRow}>
              <StatusLabel status={item.status} />
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
