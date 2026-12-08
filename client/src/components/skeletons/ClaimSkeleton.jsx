import styles from './Skeleton.module.css';

export function ClaimSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading claim" className={styles.claimBox}>
      <div className={`${styles.block} ${styles.lineShort}`} />
      <div className={`${styles.block} ${styles.lineTitle}`} />
      <div className={`${styles.block} ${styles.lineMeta}`} />
      <div className={`${styles.block} ${styles.lineTitle}`} />
      <div className={`${styles.block} ${styles.lineMeta}`} />
    </div>
  );
}
