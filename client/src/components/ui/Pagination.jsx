import styles from './Pagination.module.css';

function buildPageTokens(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }

  const tokens = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) tokens.push('ellipsis-start');
  for (let i = start; i <= end; i += 1) {
    tokens.push(i);
  }
  if (end < total - 1) tokens.push('ellipsis-end');
  tokens.push(total);

  return tokens;
}

export function Pagination({ page, pages, onPageChange }) {
  if (!pages || pages <= 1) return null;

  const tokens = buildPageTokens(page, pages);

  return (
    <nav aria-label="Pagination" className={styles.nav}>
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className={styles.btn}
      >
        Prev
      </button>
      <div className={styles.numbers}>
        {tokens.map((token) =>
          typeof token === 'string' ? (
            <span key={token} aria-hidden="true" className={styles.ellipsis}>
              ...
            </span>
          ) : (
            <button
              key={token}
              type="button"
              aria-current={token === page ? 'page' : undefined}
              onClick={() => onPageChange(token)}
              className={`${styles.btn} ${token === page ? styles.active : ''}`}
            >
              {token}
            </button>
          )
        )}
      </div>
      <button
        type="button"
        disabled={page >= pages}
        onClick={() => onPageChange(page + 1)}
        className={styles.btn}
      >
        Next
      </button>
    </nav>
  );
}
