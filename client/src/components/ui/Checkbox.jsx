import { useId } from 'react';
import styles from './Checkbox.module.css';

export function Checkbox({ label, error, id: customId, className = '', ...rest }) {
  const autoId = useId();
  const id = customId || autoId;

  return (
    <div className={`${styles.wrap} ${className}`}>
      <label htmlFor={id} className={styles.row}>
        <input id={id} type="checkbox" className={styles.box} {...rest} />
        <span className={styles.text}>{label}</span>
      </label>
      {error && (
        <div role="alert" className={styles.error}>
          {error}
        </div>
      )}
    </div>
  );
}
