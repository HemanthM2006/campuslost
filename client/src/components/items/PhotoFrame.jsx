import { Lock } from 'lucide-react';
import { useMeta } from '../../context/MetaContext.jsx';
import { CategoryIcon } from './categoryVisuals.jsx';
import styles from './PhotoFrame.module.css';

export function PhotoFrame({
  src,
  alt = '',
  category,
  imagesHidden = false,
  isSensitive = false,
  size = 'thumb',
}) {
  const { categoryLabel } = useMeta();
  const isThumb = size === 'thumb';

  if (isThumb) {
    if (isSensitive || imagesHidden) {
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
      <div className={`${styles.placeholder} ${styles.full}`}>
        <Lock size={24} strokeWidth={1.75} aria-hidden="true" />
        <span className={styles.hiddenText}>Photo hidden to protect the owner</span>
      </div>
    );
  }

  if (!src) {
    return (
      <div className={`${styles.placeholder} ${styles.full}`}>
        <CategoryIcon category={category} size={24} />
        <span className={styles.catLabel}>{categoryLabel(category) || 'Item'}</span>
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
