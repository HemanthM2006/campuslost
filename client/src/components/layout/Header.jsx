import {
  Bell,
  ChevronDown,
  FileSearch,
  HandHeart,
  LogOut,
  Menu,
  Settings as SettingsIcon,
  ShieldCheck,
  Tag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { getNotifications, markAllNotificationsRead } from '../../api/notifications.js';
import { useAuth } from '../../context/useAuth.js';
import { formatRelativeDays } from '../../utils/format.js';
import { Button } from '../ui/Button.jsx';
import { useHero } from './heroContext.js';
import styles from './Header.module.css';

function getInitials(name, email) {
  const cleaned = String(name || '').trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }
  const fallback = String(email || '').trim();
  return fallback ? fallback[0].toUpperCase() : '?';
}

function handleMenuKeyDown(event, menuRef, onCloseAndReturnFocus) {
  const items = Array.from(
    menuRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])') || []
  );
  if (items.length === 0) return;

  const currentIdx = items.indexOf(document.activeElement);
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    const next = currentIdx === -1 ? 0 : (currentIdx + 1) % items.length;
    items[next].focus();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    const prev = currentIdx <= 0 ? items.length - 1 : currentIdx - 1;
    items[prev].focus();
  } else if (event.key === 'Home') {
    event.preventDefault();
    items[0].focus();
  } else if (event.key === 'End') {
    event.preventDefault();
    items[items.length - 1].focus();
  } else if (event.key === 'Tab') {
    onCloseAndReturnFocus(false);
  }
}

export function Header() {
  const {
    user,
    unreadCount,
    setUnreadCount,
    logout,
    refreshUnread,
    connectionError,
    retryConnection,
  } = useAuth();
  const { hasHero } = useHero();
  const [openMenu, setOpenMenu] = useState(null); // 'notifications' | 'report' | 'account' | null
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileReportOpen, setMobileReportOpen] = useState(false);
  const [scrolled, setScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 8 : false
  );

  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState('');

  const location = useLocation();
  const navigate = useNavigate();

  const headerRef = useRef(null);
  const bellBtnRef = useRef(null);
  const reportBtnRef = useRef(null);
  const avatarBtnRef = useRef(null);
  const mobileMenuBtnRef = useRef(null);
  const notifPanelRef = useRef(null);
  const reportMenuRef = useRef(null);
  const accountMenuRef = useRef(null);
  const mobileDrawerRef = useRef(null);

  const routeKey = `${location.pathname}${location.search}`;
  const [prevRouteKey, setPrevRouteKey] = useState(routeKey);
  if (routeKey !== prevRouteKey) {
    setPrevRouteKey(routeKey);
    setOpenMenu(null);
    setMobileOpen(false);
    setMobileReportOpen(false);
  }

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (user) {
      refreshUnread();
    }
  }, [location.pathname, user, refreshUnread]);

  useEffect(() => {
    if (!user) return undefined;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      refreshUnread();
    }, 60000);
    return () => clearInterval(timer);
  }, [user, refreshUnread]);

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    setNotifError('');
    try {
      const res = await getNotifications();
      setNotifications(res?.notifications || []);
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
      }
    } catch {
      setNotifError('Could not load notifications.');
    } finally {
      setNotifLoading(false);
    }
  }, [setUnreadCount]);

  const closeAll = useCallback((restoreFocusTarget = null) => {
    setOpenMenu(null);
    setMobileOpen(false);
    setMobileReportOpen(false);
    if (restoreFocusTarget?.current) {
      requestAnimationFrame(() => restoreFocusTarget.current?.focus());
    }
  }, []);

  useEffect(() => {
    if (!openMenu && !mobileOpen) return undefined;

    function getActiveTriggerRef() {
      if (openMenu === 'notifications') return bellBtnRef;
      if (openMenu === 'report') return reportBtnRef;
      if (openMenu === 'account') return avatarBtnRef;
      if (mobileOpen) return mobileMenuBtnRef;
      return null;
    }

    function onPointerDown(event) {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        closeAll(null);
      }
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAll(getActiveTriggerRef());
      }
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu, mobileOpen, closeAll]);

  function toggleMenu(name, menuRef, triggerKey = null) {
    setMobileOpen(false);
    setMobileReportOpen(false);
    setOpenMenu((prev) => {
      const next = prev === name ? null : name;
      if (next === 'notifications') {
        loadNotifications();
      } else if (next && (triggerKey === 'ArrowDown' || triggerKey === 'ArrowUp')) {
        requestAnimationFrame(() => {
          const items = Array.from(
            menuRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])') || []
          );
          if (items.length > 0) {
            const target = triggerKey === 'ArrowUp' ? items[items.length - 1] : items[0];
            target.focus();
          }
        });
      }
      return next;
    });
  }

  function handleTriggerKeyDown(event, name, menuRef) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (openMenu !== name) {
        toggleMenu(name, menuRef, event.key);
      } else {
        const items = Array.from(
          menuRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])') || []
        );
        if (items.length > 0) {
          const target = event.key === 'ArrowUp' ? items[items.length - 1] : items[0];
          target.focus();
        }
      }
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead();
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // Ignore silently in dropdown
    }
  }

  async function handleLogout() {
    closeAll(null);
    await logout();
    navigate('/');
  }

  async function handleRetryConnection() {
    const ok = await retryConnection();
    if (ok) {
      navigate(0);
    }
  }

  const isTransparent = hasHero && !scrolled && !mobileOpen && !connectionError;
  const initials = user ? getInitials(user.name, user.email) : '';
  const matchNotifications = notifications.filter((n) => n.kind === 'match');
  const recentNotifications = (
    matchNotifications.length > 0 ? matchNotifications : notifications
  ).slice(0, 5);
  const unreadBadgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <>
      <header
        ref={headerRef}
        className={`${styles.header} ${isTransparent ? styles.transparent : styles.solid}`}
      >
      <div className={styles.inner}>
        <div className={styles.leftCluster}>
          <Link to="/" className={styles.brand} onClick={() => closeAll(null)}>
            <Tag size={20} strokeWidth={1.75} className={styles.logoMark} aria-hidden="true" />
            <span className={styles.wordmark}>CampusLost</span>
          </Link>

          <nav aria-label="Primary navigation" className={styles.leftNav}>
            <NavLink
              to="/browse"
              className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
            >
              Browse
            </NavLink>
            {user && (
              <NavLink
                to="/me"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
              >
                My activity
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
              >
                Admin
              </NavLink>
            )}
          </nav>
        </div>

        <div className={styles.rightCluster}>
          {user && (
            <div className={styles.menuAnchor}>
              <button
                ref={bellBtnRef}
                type="button"
                className={`${styles.iconControl} ${
                  openMenu === 'notifications' ? styles.controlActive : ''
                }`}
                aria-label={
                  unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
                }
                aria-expanded={openMenu === 'notifications'}
                aria-controls="header-notifications-panel"
                aria-haspopup="dialog"
                onClick={() => toggleMenu('notifications', notifPanelRef)}
              >
                <Bell size={19} strokeWidth={1.75} aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className={styles.unreadBadge} aria-hidden="true">
                    {unreadBadgeLabel}
                  </span>
                )}
              </button>

              {openMenu === 'notifications' && (
                <div
                  ref={notifPanelRef}
                  id="header-notifications-panel"
                  role="region"
                  aria-label="Recent notifications"
                  className={`${styles.popover} ${styles.notifPopover}`}
                >
                  <div className={styles.popoverHeader}>
                    <span className={styles.popoverTitle}>
                      {matchNotifications.length > 0 ? 'Recent matches' : 'Notifications'}
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className={styles.textAction}
                        onClick={handleMarkAllRead}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className={styles.notifBody}>
                    {notifLoading ? (
                      <div className={styles.notifState} aria-busy="true">
                        <span className={styles.notifSkeleton} />
                        <span className={styles.notifSkeleton} />
                      </div>
                    ) : notifError ? (
                      <div className={styles.notifEmpty}>
                        <p>{notifError}</p>
                        <button
                          type="button"
                          className={styles.textAction}
                          onClick={loadNotifications}
                        >
                          Try again
                        </button>
                      </div>
                    ) : recentNotifications.length === 0 ? (
                      <p className={styles.notifEmptyText}>No match notifications yet.</p>
                    ) : (
                      <ul className={styles.notifList}>
                        {recentNotifications.map((n) => (
                          <li key={n._id}>
                            <Link
                              to={n.link || '/me?tab=notifications'}
                              className={`${styles.notifItem} ${!n.read ? styles.notifUnread : ''}`}
                              onClick={() => closeAll(null)}
                            >
                              <span
                                className={`${styles.notifDot} ${
                                  !n.read ? styles.notifDotUnread : ''
                                }`}
                                aria-hidden="true"
                              />
                              <span className={styles.notifCopy}>
                                <span className={styles.notifText}>{n.text}</span>
                                <span className={styles.notifTime}>
                                  {formatRelativeDays(n.createdAt)}
                                </span>
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className={styles.popoverFooter}>
                    <Link
                      to="/me?tab=notifications"
                      className={styles.viewAllLink}
                      onClick={() => closeAll(null)}
                    >
                      View all
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className={`${styles.menuAnchor} ${styles.desktopOnly}`}>
            <button
              ref={reportBtnRef}
              type="button"
              className={styles.reportButton}
              aria-expanded={openMenu === 'report'}
              aria-haspopup="menu"
              aria-controls="header-report-menu"
              onClick={() => toggleMenu('report', reportMenuRef)}
              onKeyDown={(e) => handleTriggerKeyDown(e, 'report', reportMenuRef)}
            >
              <span>Report item</span>
              <ChevronDown
                size={16}
                strokeWidth={2}
                className={`${styles.chevron} ${openMenu === 'report' ? styles.chevronOpen : ''}`}
                aria-hidden="true"
              />
            </button>

            {openMenu === 'report' && (
              <div
                ref={reportMenuRef}
                id="header-report-menu"
                role="menu"
                aria-label="Report item options"
                className={`${styles.popover} ${styles.actionMenu}`}
                onKeyDown={(e) =>
                  handleMenuKeyDown(e, reportMenuRef, (focus) =>
                    closeAll(focus ? reportBtnRef : null)
                  )
                }
              >
                <Link
                  to="/report/lost"
                  role="menuitem"
                  className={styles.menuItem}
                  onClick={() => closeAll(null)}
                >
                  <span className={`${styles.menuIcon} ${styles.menuIconLost}`} aria-hidden="true">
                    <FileSearch size={16} strokeWidth={1.75} />
                  </span>
                  <span>I lost something</span>
                </Link>
                <Link
                  to="/report/found"
                  role="menuitem"
                  className={styles.menuItem}
                  onClick={() => closeAll(null)}
                >
                  <span className={`${styles.menuIcon} ${styles.menuIconFound}`} aria-hidden="true">
                    <HandHeart size={16} strokeWidth={1.75} />
                  </span>
                  <span>I found something</span>
                </Link>
              </div>
            )}
          </div>

          {user ? (
            <div className={`${styles.menuAnchor} ${styles.desktopOnly}`}>
              <button
                ref={avatarBtnRef}
                type="button"
                className={`${styles.avatarButton} ${
                  openMenu === 'account' ? styles.controlActive : ''
                }`}
                aria-label={`Account menu for ${user.name || user.email}`}
                aria-expanded={openMenu === 'account'}
                aria-haspopup="menu"
                aria-controls="header-account-menu"
                onClick={() => toggleMenu('account', accountMenuRef)}
                onKeyDown={(e) => handleTriggerKeyDown(e, 'account', accountMenuRef)}
              >
                <span>{initials}</span>
              </button>

              {openMenu === 'account' && (
                <div
                  ref={accountMenuRef}
                  id="header-account-menu"
                  role="menu"
                  aria-label="Account options"
                  className={`${styles.popover} ${styles.accountMenu}`}
                  onKeyDown={(e) =>
                    handleMenuKeyDown(e, accountMenuRef, (focus) =>
                      closeAll(focus ? avatarBtnRef : null)
                    )
                  }
                >
                  <div className={styles.accountSummary}>
                    <span className={styles.accountName}>{user.name || 'Campus member'}</span>
                    <span className={styles.accountEmail} title={user.email}>
                      {user.email}
                    </span>
                  </div>
                  <div className={styles.menuDivider} />
                  <Link
                    to="/me"
                    role="menuitem"
                    className={styles.menuItem}
                    onClick={() => closeAll(null)}
                  >
                    <UserIcon size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>My activity</span>
                  </Link>
                  <Link
                    to="/settings"
                    role="menuitem"
                    className={styles.menuItem}
                    onClick={() => closeAll(null)}
                  >
                    <SettingsIcon size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Settings</span>
                  </Link>
                  <div className={styles.menuDivider} />
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.menuItem}
                    onClick={handleLogout}
                  >
                    <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <NavLink
              to="/login"
              className={({ isActive }) =>
                `${styles.navLink} ${styles.desktopOnly} ${isActive ? styles.active : ''}`
              }
            >
              Log in
            </NavLink>
          )}

          <button
            ref={mobileMenuBtnRef}
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            onClick={() => {
              setOpenMenu(null);
              setMobileOpen((prev) => !prev);
            }}
            className={`${styles.iconControl} ${styles.mobileMenuBtn}`}
          >
            {mobileOpen ? (
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          ref={mobileDrawerRef}
          id="mobile-nav-panel"
          aria-label="Mobile navigation"
          className={styles.mobileDrawer}
        >
          {user && (
            <div className={styles.drawerProfile}>
              <span className={styles.drawerAvatar} aria-hidden="true">
                {initials}
              </span>
              <div className={styles.drawerIdentity}>
                <span className={styles.accountName}>{user.name || 'Campus member'}</span>
                <span className={styles.accountEmail}>{user.email}</span>
              </div>
            </div>
          )}

          <div className={styles.drawerLinks}>
            <NavLink
              to="/browse"
              className={({ isActive }) =>
                `${styles.drawerLink} ${isActive ? styles.drawerLinkActive : ''}`
              }
              onClick={() => closeAll(null)}
            >
              Browse
            </NavLink>
            {user && (
              <>
                <NavLink
                  to="/me"
                  className={({ isActive }) =>
                    `${styles.drawerLink} ${isActive ? styles.drawerLinkActive : ''}`
                  }
                  onClick={() => closeAll(null)}
                >
                  My activity
                </NavLink>
                <NavLink
                  to="/settings"
                  className={({ isActive }) =>
                    `${styles.drawerLink} ${isActive ? styles.drawerLinkActive : ''}`
                  }
                  onClick={() => closeAll(null)}
                >
                  Settings
                </NavLink>
              </>
            )}
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `${styles.drawerLink} ${isActive ? styles.drawerLinkActive : ''}`
                }
                onClick={() => closeAll(null)}
              >
                <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Admin</span>
              </NavLink>
            )}
          </div>

          <div className={styles.drawerReport}>
            <button
              type="button"
              className={`${styles.reportButton} ${styles.drawerReportBtn}`}
              aria-expanded={mobileReportOpen}
              aria-controls="mobile-report-choices"
              onClick={() => setMobileReportOpen((prev) => !prev)}
            >
              <span>Report item</span>
              <ChevronDown
                size={16}
                strokeWidth={2}
                className={`${styles.chevron} ${mobileReportOpen ? styles.chevronOpen : ''}`}
                aria-hidden="true"
              />
            </button>
            {mobileReportOpen && (
              <div id="mobile-report-choices" className={styles.drawerReportMenu}>
                <Link
                  to="/report/lost"
                  className={styles.menuItem}
                  onClick={() => closeAll(null)}
                >
                  <span className={`${styles.menuIcon} ${styles.menuIconLost}`} aria-hidden="true">
                    <FileSearch size={16} strokeWidth={1.75} />
                  </span>
                  <span>I lost something</span>
                </Link>
                <Link
                  to="/report/found"
                  className={styles.menuItem}
                  onClick={() => closeAll(null)}
                >
                  <span className={`${styles.menuIcon} ${styles.menuIconFound}`} aria-hidden="true">
                    <HandHeart size={16} strokeWidth={1.75} />
                  </span>
                  <span>I found something</span>
                </Link>
              </div>
            )}
          </div>

          <div className={styles.drawerFooter}>
            {user ? (
              <button type="button" className={styles.drawerLogout} onClick={handleLogout}>
                <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Log out</span>
              </button>
            ) : (
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `${styles.drawerLink} ${isActive ? styles.drawerLinkActive : ''}`
                }
                onClick={() => closeAll(null)}
              >
                Log in
              </NavLink>
            )}
          </div>
        </nav>
      )}
    </header>
    {connectionError && (
      <div role="alert" className={styles.connectionBanner}>
        <span>Can&apos;t reach CampusLost right now. Check your connection and try again.</span>
        <Button size="sm" variant="secondary" onClick={handleRetryConnection}>
          Retry
        </Button>
      </div>
    )}
    </>
  );
}
