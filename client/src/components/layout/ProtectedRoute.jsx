import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/useAuth.js';
import { ItemRowSkeleton } from '../skeletons/ItemRowSkeleton.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { PageHero } from './PageHero.jsx';
import styles from './RouteGuard.module.css';

export function ProtectedRoute({ children }) {
  const { user, loading, connectionError, refresh } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div>
        <PageHero title="Loading..." size="sm" />
        <div className={styles.deniedWrap}>
          <div className={styles.deniedCard}>
            <ItemRowSkeleton count={3} />
          </div>
        </div>
      </div>
    );
  }

  if (!user && connectionError) {
    return (
      <div>
        <PageHero title="Connection issue" size="sm" />
        <div className={styles.deniedWrap}>
          <ErrorState
            message="Can't reach CampusLost right now. Check your connection and try again."
            onRetry={refresh}
          />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: `${location.pathname}${location.search}` }} replace />;
  }

  return children;
}
