import { Link } from 'react-router-dom';
import { useMeta } from '../../context/MetaContext.jsx';
import { formatRelativeDays } from '../../utils/format.js';
import { RefCode } from '../ui/RefCode.jsx';
import { StatusLabel } from '../ui/StatusLabel.jsx';
import { PhotoFrame } from './PhotoFrame.jsx';
import styles from './ItemRow.module.css';

export function ItemRow({ item }) {
  const { categoryLabel, formatLocation } = useMeta();
  const firstImage = item.images?.[0];
  const locationText = formatLocation(item);
  const attributes = item.detailsHidden
    ? 'Details hidden for security'
    : [item.color, item.brand].filter(Boolean).join(', ');
  const middleMeta =
    item.type === 'found'
      ? item.heldAt === 'at-desk'
        ? 'At Security desk'
        : 'With finder'
      : categoryLabel(item.category);

  return (
    <Link to={`/items/${item._id}`} className={styles.row}>
      <PhotoFrame
        src={firstImage?.path}
        alt=""
        category={item.category}
        imagesHidden={item.imagesHidden}
        isSensitive={item.isSensitive}
        size="thumb"
      />
      <div className={styles.body}>
        <div className={styles.topRow}>
          <div className={styles.titleLine}>
            <span className={styles.title}>{item.title}</span>
            {attributes && <span className={styles.attrs}>{attributes}</span>}
          </div>
          <div className={styles.badges}>
            <StatusLabel status={item.type} />
            <StatusLabel status={item.status} />
          </div>
        </div>

        <div className={styles.meta}>
          <span className={styles.location} title={locationText}>
            {locationText}
          </span>
          <span aria-hidden="true" className={styles.sep}>
            ·
          </span>
          <span className={styles.metaItem}>{middleMeta}</span>
          <span aria-hidden="true" className={styles.sep}>
            ·
          </span>
          <span className={styles.metaItem}>{formatRelativeDays(item.date)}</span>
          <span aria-hidden="true" className={styles.sep}>
            ·
          </span>
          <span className={styles.metaItem}>
            <RefCode code={item.refCode} variant="inline" />
          </span>
        </div>
      </div>
    </Link>
  );
}
