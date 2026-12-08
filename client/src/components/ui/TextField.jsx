import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useId, useState } from 'react';
import styles from './Field.module.css';

export const TextField = forwardRef(function TextField(
  {
    label,
    required,
    optional = false,
    hideRequiredLabel = false,
    counter = '',
    helper,
    error,
    id: customId,
    type = 'text',
    className = '',
    ...rest
  },
  ref
) {
  const autoId = useId();
  const id = customId || autoId;
  const isPassword = type === 'password';
  const [showPassword, setShowPassword] = useState(false);

  const effectiveType = isPassword && showPassword ? 'text' : type;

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
      <div className={styles.inputWrap}>
        <input
          ref={ref}
          id={id}
          type={effectiveType}
          required={required}
          aria-invalid={Boolean(error)}
          className={`${styles.control} ${isPassword ? styles.controlWithToggle : ''} ${
            error ? styles.controlError : ''
          }`}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className={styles.toggleBtn}
          >
            {showPassword ? (
              <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {error && (
        <div role="alert" className={styles.error}>
          {error}
        </div>
      )}
    </div>
  );
});
