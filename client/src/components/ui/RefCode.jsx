import styles from './RefCode.module.css';

export function RefCode({ code, size = 'sm', variant = 'tag' }) {
  if (!code) return null;
  if (variant === 'inline') {
    return <span className={styles.inline}>{code}</span>;
  }
  return (
    <span className={`${styles.tag} ${size === 'lg' ? styles.lg : styles.sm}`}>
      {code}
    </span>
  );
}
