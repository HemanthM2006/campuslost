import styles from './Skeleton.module.css';

export function MatchListSkeleton({ count = 3 }) {
  return (
    <div aria-busy="true" aria-label="Loading matches" className={styles.matchBox}>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className={styles.matchRow}>
          <div className={`${styles.block} ${styles.lineShort}`} />
          <div className={`${styles.block} ${styles.lineTitle}`} />
          <div className={`${styles.block} ${styles.lineMeta}`} />
        </div>
      ))}
    </div>
  );
}
