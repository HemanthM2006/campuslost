import styles from './Skeleton.module.css';

export function ItemCardSkeleton({ count = 6 }) {
  return (
    <div aria-busy="true" aria-label="Loading items" className={styles.cardGrid}>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className={styles.cardSkel}>
          <div className={`${styles.block} ${styles.cardMedia}`} />
          <div className={styles.cardBody}>
            <div className={`${styles.block} ${styles.cardTitle}`} />
            <div className={`${styles.block} ${styles.cardMeta}`} />
          </div>
        </div>
      ))}
    </div>
  );
}
