import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMeta } from '../../context/MetaContext.jsx';
import { useTilt3d } from '../../hooks/useTilt3d.js';
import { formatRelativeDays } from '../../utils/format.js';
import { MapBackdrop } from '../ui/MapBackdrop.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';
import { CategoryIcon, getCategoryTint } from './categoryVisuals.jsx';
import styles from './ItemCard.module.css';

export function ItemCard({ item }) {
  const { formatLocation } = useMeta();
  const { ref, onPointerMove, onPointerLeave } = useTilt3d(4);
  const sensitive = Boolean(item.isSensitive || item.imagesHidden || item.detailsHidden);
  const hidePhoto = Boolean(item.imagesHidden);
  const photo = !hidePhoto ? item.images?.[0] : null;
  const tint = getCategoryTint(item.category, sensitive);
  const locationText = formatLocation(item);
  const metaText = `${locationText} · ${formatRelativeDays(item.date)}`;

  return (
    <Link
      ref={ref}
      to={`/items/${item._id}`}
      className={styles.card}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div className={styles.surface}>
        <div
          className={`${styles.media} ${photo ? styles.mediaPhoto : styles.mediaBand} ${
            !photo ? styles[`tint_${tint}`] : ''
          }`}
        >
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
                <CategoryIcon category={item.category} size={28} />
              </div>
            </>
          )}

          <span className={styles.typeOverlay}>
            <StatusLabel status={item.type} variant="solid" />
          </span>

          {Boolean(item.imagesHidden) && (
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
            <div className={styles.statusRow}>
              <StatusLabel status={item.status} />
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
