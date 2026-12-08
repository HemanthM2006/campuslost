import styles from './Skeleton.module.css';

export function ItemRowSkeleton({ count = 5 }) {
  return (
    <div aria-busy="true" aria-label="Loading items" className={styles.rowList}>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className={styles.row}>
          <div className={`${styles.block} ${styles.thumb}`} />
          <div className={styles.rowBody}>
            <div className={`${styles.block} ${styles.lineShort}`} />
            <div className={`${styles.block} ${styles.lineTitle}`} />
            <div className={`${styles.block} ${styles.lineMeta}`} />
          </div>
        </div>
      ))}
    </div>
  );
}
