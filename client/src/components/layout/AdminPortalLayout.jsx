import {
  ClipboardCheck,
  ExternalLink,
  FileText,
  Flag,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { MapBackdrop } from '../ui/MapBackdrop.jsx';
import styles from './AdminPortalLayout.module.css';

export const ADMIN_SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'claims', label: 'Claims', icon: ClipboardCheck },
  { id: 'custody', label: 'Security desk', icon: ShieldCheck },
  { id: 'flags', label: 'Flagged items', icon: Flag },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'activity', label: 'Activity log', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AdminPortalLayout({ activeSection, onSelectSection, counts = {}, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate('/admin/login', { replace: true });
  }

  function handleSelect(sectionId) {
    setMobileNavOpen(false);
    if (onSelectSection) {
      onSelectSection(sectionId);
    } else {
      navigate(sectionId === 'dashboard' ? '/admin' : `/admin?tab=${sectionId}`);
    }
  }

  const navContent = (
    <>
      <div className={styles.navGroup} role="navigation" aria-label="Admin portal sections">
        {ADMIN_SECTIONS.map(({ id, label, icon: SectionIcon }) => {
          const active = activeSection === id;
          const badgeCount = counts[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              aria-current={active ? 'page' : undefined}
              className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
            >
              <SectionIcon size={17} strokeWidth={1.75} className={styles.navIcon} aria-hidden="true" />
              <span className={styles.navLabel}>{label}</span>
              {typeof badgeCount === 'number' && badgeCount > 0 && (
                <span className={styles.navCount}>{badgeCount}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className={styles.sidebarFooter}>
        <div className={styles.adminIdentity}>
          <span className={styles.adminRole}>Security desk / Admin</span>
          <span className={styles.adminEmail}>{user?.email}</span>
        </div>
        <div className={styles.sidebarActions}>
          <Link to="/browse" className={styles.utilityLink}>
            <ExternalLink size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Public board</span>
          </Link>
          <button type="button" onClick={handleLogout} className={styles.logoutBtn}>
            <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <MapBackdrop variant="sidebar" showPins={false} />
        <div className={styles.sidebarInner}>
          <Link to="/admin" className={styles.brand}>
            <Tag size={20} strokeWidth={1.75} className={styles.logoMark} aria-hidden="true" />
            <div className={styles.brandText}>
              <span className={styles.wordmark}>CampusLost</span>
              <span className={styles.subLabel}>Admin portal</span>
            </div>
          </Link>

          <div className={styles.desktopSidebarBody}>{navContent}</div>

          <button
            type="button"
            aria-expanded={mobileNavOpen}
            aria-controls="admin-mobile-nav"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className={styles.mobileToggle}
          >
            {mobileNavOpen ? (
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{mobileNavOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>

        {mobileNavOpen && (
          <div id="admin-mobile-nav" className={styles.mobileSidebarBody}>
            {navContent}
          </div>
        )}
      </aside>

      <main className={styles.workspace}>
        <div className={styles.workspaceInner}>{children}</div>
      </main>
    </div>
  );
}
