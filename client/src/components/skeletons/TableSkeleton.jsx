import styles from './Skeleton.module.css';

export function TableSkeleton({ rows = 5 }) {
  return (
    <div aria-busy="true" aria-label="Loading table" className={styles.tableWrap}>
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className={styles.tableRow}>
          <div className={`${styles.block} ${styles.cell}`} />
          <div className={`${styles.block} ${styles.cell}`} />
          <div className={`${styles.block} ${styles.cell}`} />
          <div className={`${styles.block} ${styles.cell}`} />
        </div>
      ))}
    </div>
  );
}
