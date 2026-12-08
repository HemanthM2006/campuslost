import styles from './Skeleton.module.css';

export function ItemDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading item details" className={styles.stack}>
      <div className={`${styles.block} ${styles.lineShort}`} />
      <div className={`${styles.block} ${styles.lineTitle}`} />
      <div className={styles.detailGrid}>
        <div className={`${styles.block} ${styles.photoBox}`} />
        <div className={styles.stack}>
          <div className={`${styles.block} ${styles.lineTitle}`} />
          <div className={`${styles.block} ${styles.lineMeta}`} />
          <div className={`${styles.block} ${styles.lineMeta}`} />
          <div className={`${styles.block} ${styles.lineTitle}`} />
          <div className={`${styles.block} ${styles.lineShort}`} />
        </div>
      </div>
    </div>
  );
}
