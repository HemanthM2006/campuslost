import { Compass } from 'lucide-react';
import { PageHero } from '../components/layout/PageHero.jsx';
import { Button } from '../components/ui/Button.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import styles from './StaticPage.module.css';

export function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className={styles.page}>
      <PageHero
        title="Page not found"
        subtitle="The page you requested could not be found on CampusLost."
        size="sm"
      />

      <div className={styles.container}>
        <div className={styles.notFoundCard}>
          <div className={styles.notFoundIcon} aria-hidden="true">
            <Compass size={24} strokeWidth={1.75} />
          </div>
          <h2 className={styles.notFoundTitle}>We could not find that route</h2>
          <p className={styles.notFoundText}>
            Return to the campus board to browse active lost and found reports or file a new report.
          </p>
          <div className={styles.notFoundActions}>
            <Button to="/browse" variant="primary">
              Browse reports
            </Button>
            <Button to="/" variant="secondary">
              Go to Home
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
