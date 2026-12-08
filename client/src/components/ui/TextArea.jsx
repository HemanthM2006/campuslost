import { forwardRef, useId } from 'react';
import styles from './TextArea.module.css';

export const TextArea = forwardRef(function TextArea(
  {
    label,
    required,
    optional = false,
    hideRequiredLabel = false,
    counter = '',
    helper,
    error,
    id: customId,
    rows = 4,
    className = '',
    ...rest
  },
  ref
) {
  const autoId = useId();
  const id = customId || autoId;

  return (
    <div className={`${styles.field} ${className}`}>
      {(label || counter) && (
        <div className={styles.labelRow}>
          {label && (
            <label htmlFor={id} className={styles.label}>
              {label}
              {optional && <span className={styles.required}> (optional)</span>}
              {!optional && required && !hideRequiredLabel && (
                <span className={styles.required}> (required)</span>
              )}
            </label>
          )}
          {counter && <span className={styles.counter}>{counter}</span>}
        </div>
      )}
      {helper && <div className={styles.helper}>{helper}</div>}
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        className={`${styles.textarea} ${error ? styles.controlError : ''}`}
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
