import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import * as authApi from '../api/auth.js';
import { getNotifications } from '../api/notifications.js';
import { AuthContext } from './useAuth.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [connectionError, setConnectionError] = useState(false);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const userRef = useRef(user);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const refreshUnread = useCallback(async (currentUser) => {
    if (!currentUser) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await getNotifications();
      setUnreadCount(res?.unreadCount || 0);
    } catch {
      // Ignore notification fetch errors silently in background
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await authApi.getMe();
      const nextUser = res?.user || null;
      setConnectionError(false);
      setUser(nextUser);
      await refreshUnread(nextUser);
      return nextUser;
    } catch (err) {
      if (err?.status === 0) {
        setConnectionError(true);
        setUser(null);
        return null;
      }
      setConnectionError(false);
      setUser(null);
      setUnreadCount(0);
      return null;
    } finally {
      setLoading(false);
    }
  }, [refreshUnread]);

  useEffect(() => {
    let active = true;
    authApi
      .getMe()
      .then(async (res) => {
        if (!active) return;
        const nextUser = res?.user || null;
        setConnectionError(false);
        setUser(nextUser);
        await refreshUnread(nextUser);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 0) {
          setConnectionError(true);
          setUser(null);
          return;
        }
        setConnectionError(false);
        setUser(null);
        setUnreadCount(0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshUnread]);

  useEffect(() => {
    function handleSessionExpired() {
      if (!userRef.current) return;
      const msg = 'Your session expired. Please log in again.';
      userRef.current = null;
      setUser(null);
      setUnreadCount(0);
      setSessionExpiredMessage(msg);
      const loginPath = location.pathname.startsWith('/admin') ? '/admin/login' : '/login';
      if (location.pathname !== loginPath) {
        const from = `${location.pathname}${location.search}${location.hash}`;
        navigate(loginPath, {
          replace: true,
          state: { from, sessionMessage: msg },
        });
      }
    }

    function handleNetworkError() {
      setConnectionError(true);
    }

    function handleNetworkOk() {
      setConnectionError(false);
    }

    window.addEventListener('campuslost:session-expired', handleSessionExpired);
    window.addEventListener('campuslost:network-error', handleNetworkError);
    window.addEventListener('campuslost:network-ok', handleNetworkOk);
    return () => {
      window.removeEventListener('campuslost:session-expired', handleSessionExpired);
      window.removeEventListener('campuslost:network-error', handleNetworkError);
      window.removeEventListener('campuslost:network-ok', handleNetworkOk);
    };
  }, [location.hash, location.pathname, location.search, navigate]);

  const login = useCallback(
    async (credentials) => {
      const res = await authApi.login(credentials);
      setConnectionError(false);
      setSessionExpiredMessage('');
      setUser(res.user);
      await refreshUnread(res.user);
      return res.user;
    },
    [refreshUnread]
  );

  const loginAdmin = useCallback(
    async (credentials) => {
      const res = await authApi.adminLogin(credentials);
      setConnectionError(false);
      setSessionExpiredMessage('');
      setUser(res.user);
      await refreshUnread(res.user);
      return res.user;
    },
    [refreshUnread]
  );

  const register = useCallback(
    async (payload) => {
      const res = await authApi.register(payload);
      setConnectionError(false);
      setSessionExpiredMessage('');
      setUser(res.user);
      await refreshUnread(res.user);
      return res.user;
    },
    [refreshUnread]
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    setUnreadCount(0);
    setSessionExpiredMessage('');
  }, []);

  const retryConnection = useCallback(async () => {
    try {
      const res = await authApi.getMe();
      const nextUser = res?.user || null;
      setConnectionError(false);
      setUser(nextUser);
      await refreshUnread(nextUser);
      return true;
    } catch (err) {
      if (err?.status === 0) {
        setConnectionError(true);
        return false;
      }
      setConnectionError(false);
      setUser(null);
      setUnreadCount(0);
      return true;
    } finally {
      setLoading(false);
    }
  }, [refreshUnread]);

  const clearSessionExpiredMessage = useCallback(() => setSessionExpiredMessage(''), []);
  const updateUser = useCallback((nextUser) => setUser(nextUser), []);
  const refreshUnreadForUser = useCallback(() => refreshUnread(user), [refreshUnread, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        connectionError,
        sessionExpiredMessage,
        clearSessionExpiredMessage,
        unreadCount,
        setUnreadCount,
        refreshUnread: refreshUnreadForUser,
        login,
        loginAdmin,
        register,
        logout,
        refresh,
        retryConnection,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
