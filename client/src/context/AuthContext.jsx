import { useCallback, useEffect, useState } from 'react';
import * as authApi from '../api/auth.js';
import { getNotifications } from '../api/notifications.js';
import { AuthContext } from './useAuth.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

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
      setUser(nextUser);
      await refreshUnread(nextUser);
      return nextUser;
    } catch {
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
        setUser(nextUser);
        await refreshUnread(nextUser);
      })
      .catch(() => {
        if (!active) return;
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

  const login = useCallback(
    async (credentials) => {
      const res = await authApi.login(credentials);
      setUser(res.user);
      await refreshUnread(res.user);
      return res.user;
    },
    [refreshUnread]
  );

  const loginAdmin = useCallback(
    async (credentials) => {
      const res = await authApi.adminLogin(credentials);
      setUser(res.user);
      await refreshUnread(res.user);
      return res.user;
    },
    [refreshUnread]
  );

  const register = useCallback(
    async (payload) => {
      const res = await authApi.register(payload);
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
  }, []);

  const refreshUnreadForUser = useCallback(() => refreshUnread(user), [refreshUnread, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadCount,
        setUnreadCount,
        refreshUnread: refreshUnreadForUser,
        login,
        loginAdmin,
        register,
        logout,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
