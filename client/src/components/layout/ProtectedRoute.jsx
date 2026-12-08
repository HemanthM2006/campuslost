import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { ItemRowSkeleton } from '../skeletons/ItemRowSkeleton.jsx';
import { PageHero } from './PageHero.jsx';
import styles from './RouteGuard.module.css';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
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

  if (!user) {
    return <Navigate to="/login" state={{ from: `${location.pathname}${location.search}` }} replace />;
  }

  return children;
}
