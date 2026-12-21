import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { api, setAccessToken, setActiveOrgId, setSessionExpiredHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [managedBusinesses, setManagedBusinesses] = useState([]);
  const [activeOrgId, setActiveOrgIdState] = useState(null);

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
    setManagedBusinesses(data.data.managedBusinesses || []);
    setActiveOrgIdState(data.data.activeOrgId || data.data.user?.orgId || null);
    setActiveOrgId(data.data.activeOrgId || data.data.user?.orgId || null);
    return data.data.user;
  };

  // Switch the active business for all subsequent API calls.
  const switchBusiness = useCallback((orgId) => {
    setActiveOrgIdState(orgId);
    setActiveOrgId(orgId);
  }, []);

  const setManagedList = useCallback((list) => {
    setManagedBusinesses(list);
  }, []);

  // Try silent login via refresh cookie on first mount.
  useEffect(() => {
    setSessionExpiredHandler(async () => { clearAuth(); });
    (async () => {
      try {
        const { data } = await axios.post('/api/auth/refresh', null, { withCredentials: true });
        applyAuth(data.data.user, data.data.accessToken);
        refreshMe(); // load managed businesses + active org
      } catch {
        // not logged in — stay on login page
      } finally {
        setBooting(false);
      }
    })();
  }, [applyAuth, clearAuth, refreshMe]);

  return (
    <AuthContext.Provider value={{ user, booting, managedBusinesses, activeOrgId, switchBusiness, setManagedList, login, loginMfa, register, logout, refreshMe, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
