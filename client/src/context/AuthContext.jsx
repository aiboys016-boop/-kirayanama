import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { api, setAccessToken, setSessionExpiredHandler } from '../api/client';
import { getPublicConfig } from '../lib/demo';

// Demo mode: which seeded account a protected path needs.
const roleFromPath = (p = window.location.pathname) =>
  p.startsWith('/tenant') ? 'tenant' : p.startsWith('/staff') ? 'staff' : p.startsWith('/admin') ? 'admin' : null;

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  const applyAuth = useCallback((userData, token) => {
    setUser(userData);
    setAccessToken(token);
  }, []);

  const clearAuth = useCallback(() => {
    setUser(null);
    setAccessToken(null);
  }, []);

  /** Demo mode only: one-tap session as the seeded owner / tenant / staff. */
  const demoLogin = useCallback(async (role = 'admin') => {
    const { data } = await axios.post('/api/auth/demo', { role }, { withCredentials: true });
    applyAuth(data.data.user, data.data.accessToken);
    return data.data.user;
  }, [applyAuth]);

  // Try silent login via refresh cookie on first mount. In demo mode a
  // missing/expired session silently becomes a fresh demo session — owners
  // watching a pitch never see a login screen or get logged out.
  useEffect(() => {
    setSessionExpiredHandler(async () => {
      const cfg = await getPublicConfig();
      const role = roleFromPath();
      if (cfg.demo && role) {
        try { await demoLogin(role); return; } catch { /* fall through */ }
      }
      clearAuth();
    });
    (async () => {
      try {
        const { data } = await axios.post('/api/auth/refresh', null, { withCredentials: true });
        const want = roleFromPath();
        const cfg = want ? await getPublicConfig() : { demo: false };
        if (cfg.demo && want && data.data.user?.role !== want) await demoLogin(want);
        else applyAuth(data.data.user, data.data.accessToken);
      } catch {
        try {
          const cfg = await getPublicConfig();
          const role = roleFromPath();
          if (cfg.demo && role) await demoLogin(role);
        } catch { /* not logged in */ }
      } finally {
        setBooting(false);
      }
    })();
  }, [applyAuth, clearAuth, demoLogin]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    // 2FA accounts: no session yet — the caller must complete loginMfa().
    if (data.data.mfaRequired) return { mfaRequired: true, mfaToken: data.data.mfaToken };
    applyAuth(data.data.user, data.data.accessToken);
    return data.data.user;
  };

  const loginMfa = async (mfaToken, code) => {
    const { data } = await api.post('/auth/login/mfa', { mfaToken, code });
    applyAuth(data.data.user, data.data.accessToken);
    return data.data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    applyAuth(data.data.user, data.data.accessToken);
    return data.data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearAuth();
    }
  };

  const refreshMe = async () => {
    const { data } = await api.get('/auth/me');
    setUser(data.data.user);
    return data.data.user;
  };

  return (
    <AuthContext.Provider value={{ user, booting, login, loginMfa, register, logout, refreshMe, setUser, demoLogin }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
