import { forwardRef, useId } from 'react';
import styles from './Select.module.css';

export const Select = forwardRef(function Select(
  {
    label,
    required,
    optional = false,
    hideRequiredLabel = false,
    helper,
    error,
    id: customId,
    children,
    className = '',
    ...rest
  },
  ref
) {
  const autoId = useId();
  const id = customId || autoId;

  return (
    <div className={`${styles.field} ${className}`}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
          {optional && <span className={styles.required}> (optional)</span>}
          {!optional && required && !hideRequiredLabel && (
            <span className={styles.required}> (required)</span>
          )}
        </label>
      )}
      {helper && <div className={styles.helper}>{helper}</div>}
      <select
        ref={ref}
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        className={`${styles.select} ${error ? styles.controlError : ''}`}
        {...rest}
      >
        {children}
      </select>
      {error && (
        <div role="alert" className={styles.error}>
          {error}
        </div>
      )}
    </div>
  );
});
