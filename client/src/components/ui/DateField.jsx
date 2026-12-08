import { forwardRef, useId } from 'react';
import styles from './DateField.module.css';

export const DateField = forwardRef(function DateField(
  { label, required, helper, error, id: customId, className = '', ...rest },
  ref
) {
  const autoId = useId();
  const id = customId || autoId;

  return (
    <div className={`${styles.field} ${className}`}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
          {required && <span className={styles.required}> (required)</span>}
        </label>
      )}
      {helper && <div className={styles.helper}>{helper}</div>}
      <input
        ref={ref}
        type="date"
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        className={`${styles.input} ${error ? styles.controlError : ''}`}
        {...rest}
      />
      {error && (
        <div role="alert" className={styles.error}>
          {error}
        </div>
      )}
    </div>
  );
});
