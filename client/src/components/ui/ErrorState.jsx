import { Button } from './Button.jsx';
import styles from './ErrorState.module.css';

export function ErrorState({ message = 'Could not load this data.', onRetry }) {
  return (
    <div role="alert" className={styles.box}>
      <p className={styles.message}>{message}</p>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
