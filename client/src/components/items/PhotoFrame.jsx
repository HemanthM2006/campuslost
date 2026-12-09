import { Lock } from 'lucide-react';
import { useMeta } from '../../context/MetaContext.jsx';
import { CategoryIcon } from './categoryVisuals.jsx';
import styles from './PhotoFrame.module.css';

export function PhotoFrame({
  src,
  alt = '',
  category,
  imagesHidden = false,
  size = 'thumb',
}) {
  const { categoryLabel } = useMeta();
  const isThumb = size === 'thumb';

  if (isThumb) {
    if (imagesHidden) {
      return (
        <div
          role="img"
          aria-label="Sensitive item, photo hidden"
          className={styles.thumbTile}
        >
          <Lock size={20} strokeWidth={1.75} aria-hidden="true" />
        </div>
      );
    }

    if (src) {
      return (
        <div className={styles.thumbFrame}>
          <img
            src={src}
            alt={alt}
            width={56}
            height={56}
            loading="lazy"
            className={styles.img}
          />
        </div>
      );
    }

    return (
      <div aria-hidden="true" className={styles.thumbTile}>
        <CategoryIcon category={category} size={20} />
      </div>
    );
  }

  if (imagesHidden) {
    return (
      <div className={`${styles.placeholder} ${styles.slimBand}`}>
        <span className={styles.bandIcon} aria-hidden="true">
          <CategoryIcon category={category} size={22} />
        </span>
        <div className={styles.bandCopy}>
          <span className={styles.catLabel}>{categoryLabel(category) || 'Item'}</span>
          <span className={styles.hiddenText}>Photo hidden to protect the owner</span>
        </div>
        <Lock size={16} strokeWidth={1.75} className={styles.bandLock} aria-hidden="true" />
      </div>
    );
  }

  if (!src) {
    return (
      <div className={`${styles.placeholder} ${styles.slimBand}`}>
        <span className={styles.bandIcon} aria-hidden="true">
          <CategoryIcon category={category} size={22} />
        </span>
        <div className={styles.bandCopy}>
          <span className={styles.catLabel}>{categoryLabel(category) || 'Item'}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.frame} ${styles.full}`}>
      <img
        src={src}
        alt={alt}
        width={640}
        height={480}
        loading="lazy"
        className={styles.img}
      />
    </div>
  );
}
