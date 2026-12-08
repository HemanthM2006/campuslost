import { Link } from 'react-router-dom';
import styles from './Button.module.css';

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  to,
  type = 'button',
  className = '',
  ...rest
}) {
  const classes = [styles.button, styles[variant], styles[size], className]
    .filter(Boolean)
    .join(' ');

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
