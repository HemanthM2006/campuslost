import { ShieldAlert } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/useAuth.js';
import { ItemRowSkeleton } from '../skeletons/ItemRowSkeleton.jsx';
import { Button } from '../ui/Button.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Footer } from './Footer.jsx';
import { Header } from './Header.jsx';
import { PageHero } from './PageHero.jsx';
import styles from './RouteGuard.module.css';

export function AdminRoute({ children }) {
  const { user, loading, connectionError, refresh } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className={styles.loading}>
        <ItemRowSkeleton count={3} />
      </div>
    );
  }

  if (!user && connectionError) {
    return (
      <div className={styles.deniedWrap} style={{ paddingTop: '96px' }}>
        <ErrorState
          message="Can't reach CampusLost right now. Check your connection and try again."
          onRetry={refresh}
        />
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/admin/login"
        state={{ from: `${location.pathname}${location.search}` }}
        replace
      />
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className={styles.deniedShell}>
        <Header />
        <main className={styles.deniedMain}>
          <PageHero
            title="You don't have access"
            subtitle="The Admin portal is restricted to Campus Security desk staff."
            size="sm"
          />
          <div className={styles.deniedWrap}>
            <div className={styles.deniedCard}>
              <div className={styles.deniedIcon} aria-hidden="true">
                <ShieldAlert size={28} strokeWidth={1.75} />
              </div>
              <h2 className={styles.deniedTitle}>Admin access required</h2>
              <p className={styles.deniedBody}>
                You are signed in as {user.name} ({user.email}) with a {user.role} account. Only
                authorised Security desk admin accounts can open /admin.
              </p>
              <div className={styles.deniedActions}>
                <Button to="/me" variant="primary">
                  Open Student portal
                </Button>
                <Button to="/browse" variant="secondary">
                  Browse reports
                </Button>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return children;
}
