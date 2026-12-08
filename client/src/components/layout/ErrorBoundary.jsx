import { Component } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui/Button.jsx';
import styles from './ErrorBoundary.module.css';

const CHUNK_RELOAD_KEY = 'campuslost:chunk-reload';

function isChunkLoadError(error) {
  const msg = String(error?.message || '');
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed')
  );
}

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, autoReloading: false };
  }

  static getDerivedStateFromError(error) {
    if (isChunkLoadError(error) && typeof window !== 'undefined') {
      try {
        if (window.sessionStorage.getItem(CHUNK_RELOAD_KEY) !== '1') {
          return { hasError: true, autoReloading: true };
        }
      } catch {
        // Ignore storage restrictions
      }
    }
    return { hasError: true, autoReloading: false };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled application error:', error, info);
    if (this.state.autoReloading && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
      } catch {
        // Ignore storage restrictions
      }
      window.location.reload();
    }
  }

  render() {
    if (this.state.autoReloading) {
      return null;
    }

    if (this.state.hasError) {
      return (
        <div className={styles.wrap}>
          <div role="alert" className={styles.card}>
            <h1 className={styles.title}>Something went wrong</h1>
            <p className={styles.copy}>
              We could not finish loading this view. Reloading the page usually fixes it.
            </p>
            <div className={styles.actions}>
              <Button type="button" variant="primary" onClick={() => window.location.reload()}>
                Reload page
              </Button>
              <Link to="/" className={styles.homeLink}>
                Go to home page
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
