import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import axios from 'axios';
import { api, setAccessToken, setActiveOrgId, setSessionExpiredHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [managedBusinesses, setManagedBusinesses] = useState([]);
  const [activeOrgId, setActiveOrgIdState] = useState(null);
  // Extra /auth/me info (platform-admin flag, PG name) shared with the layout,
  // so the layout doesn't fire its own duplicate /auth/me request.
  const [meInfo, setMeInfo] = useState({ platformAdmin: false, pgName: '' });

  const applyAuth = useCallback((userData, token) => {
    setUser(userData);
    setAccessToken(token);
    // Multi-business: pick the primary org as the default active business.
    setActiveOrgId(userData?.orgId || null);
  }, []);

  const clearAuth = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    setActiveOrgId(null);
    setManagedBusinesses([]);
    setActiveOrgIdState(null);
  }, []);

  /** Login via email + password. */
  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    // 2FA accounts: no session yet — the caller must complete loginMfa().
    if (data.data.mfaRequired) return { mfaRequired: true, mfaToken: data.data.mfaToken };
    applyAuth(data.data.user, data.data.accessToken);
    refreshMe().catch(() => {});
    return data.data.user;
  };

  const loginMfa = async (mfaToken, code) => {
    const { data } = await api.post('/auth/login/mfa', { mfaToken, code });
    applyAuth(data.data.user, data.data.accessToken);
    refreshMe().catch(() => {});
    return data.data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    applyAuth(data.data.user, data.data.accessToken);
    refreshMe().catch(() => {});
    return data.data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearAuth();
    }
  };

  // Memoized: it is used inside effects. (A non-memoized version here caused an
  // endless /auth/refresh + /auth/me loop — every render re-ran the boot effect.)
  const refreshMe = useCallback(async () => {
    const { data } = await api.get('/auth/me');
    setUser(data.data.user);
    setManagedBusinesses(data.data.managedBusinesses || []);
    setActiveOrgIdState(data.data.activeOrgId || data.data.user?.orgId || null);
    setActiveOrgId(data.data.activeOrgId || data.data.user?.orgId || null);
    setMeInfo({ platformAdmin: !!data.data.platformAdmin, pgName: data.data.pgName || '' });
    return data.data.user;
  }, []);

  // Switch the active business for all subsequent API calls.
  const switchBusiness = useCallback((orgId) => {
    setActiveOrgIdState(orgId);
    setActiveOrgId(orgId);
  }, []);

  const setManagedList = useCallback((list) => {
    setManagedBusinesses(list);
  }, []);

  // Try silent login via refresh cookie — exactly ONCE per page load.
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return; // also guards React StrictMode's double-mount
    booted.current = true;
    setSessionExpiredHandler(async () => { clearAuth(); });
    (async () => {
      try {
        const { data } = await axios.post('/api/auth/refresh', null, { withCredentials: true });
        applyAuth(data.data.user, data.data.accessToken);
        refreshMe().catch(() => {}); // load managed businesses + active org
      } catch {
        // not logged in — stay on login page
      } finally {
        setBooting(false);
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthContext.Provider value={{ user, booting, meInfo, managedBusinesses, activeOrgId, switchBusiness, setManagedList, login, loginMfa, register, logout, refreshMe, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
