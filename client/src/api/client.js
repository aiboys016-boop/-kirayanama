import axios from 'axios';

/**
 * Axios instance with:
 *  - access token injection from memory (set by AuthContext)
 *  - automatic refresh-on-401 (single-flight) using the httpOnly cookie
 */
let accessToken = null;
let activeOrgId = null;
let onSessionExpired = () => {};

export const setAccessToken = (t) => {
  accessToken = t;
};
export const setActiveOrgId = (id) => {
  activeOrgId = id || null;
};
export const getActiveOrgId = () => activeOrgId;
export const setSessionExpiredHandler = (fn) => {
  onSessionExpired = fn;
};

/**
 * API base. Same-origin by default ('/api' — works with the dev proxy and a
 * reverse-proxied Docker deploy). For a split deploy (frontend and backend on
 * different origins, e.g. Vercel + Render) set VITE_API_URL=https://api.example.com/api.
 */
export const API_BASE = import.meta.env.VITE_API_URL || '/api';

/** Resolve a server asset path (e.g. /uploads/x.png) to a loadable URL —
 *  same-origin in dev, the API origin for split deploys. */
export const assetUrl = (p) => (!p ? '' : p.startsWith('http') ? p : `${API_BASE.replace(/\/api\/?$/, '')}${p}`);

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 30000, // never spin forever
});

/** Wake a sleeping server early (call on the landing / login page). */
export const warmUp = () => { fetch(`${API_BASE}/health`, { credentials: 'omit' }).catch(() => {}); };

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
    config.headers['X-Access-Token'] = accessToken; // survives proxies that strip Authorization
  }
  // Multi-business: which PG business this request acts within.
  if (activeOrgId) {
    config.headers['X-Org-Id'] = activeOrgId;
  }
  return config;
});

let refreshing = null;

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    // Server waking up (Render free sleeps) or DB reconnecting: the request was
    // never processed, so wait a moment and try again — up to ~40 s in total.
    const safe = (original?.method || 'get') === 'get' || /\/auth\/(login|refresh|demo|me)/.test(original?.url || '');
    const noReply = !error.response && error.code !== 'ERR_CANCELED';
    if (original && (status === 503 || status === 502 || (noReply && safe)) && (original._wake || 0) < 8) {
      original._wake = (original._wake || 0) + 1;
      window.dispatchEvent(new CustomEvent('kirayanama:waking', { detail: original._wake }));
      await new Promise((r) => setTimeout(r, 2500 + original._wake * 500));
      return api(original);
    }

    // Server said "slow down" (429): never surface it — wait quietly and retry.
    // Login/password endpoints are excluded so the brute-force guard still works.
    const isAuthGuess = /\/auth\/(login|register|forgot-password|reset-password|mfa)/.test(original?.url || '');
    if (original && status === 429 && !isAuthGuess && (original._slow || 0) < 5) {
      original._slow = (original._slow || 0) + 1;
      const ra = Number(error.response?.headers?.['retry-after']);
      const wait = Math.min(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 1500 * original._slow, 6000);
      await new Promise((r) => setTimeout(r, wait));
      return api(original);
    }

    // Try refresh exactly once per request, never for auth endpoints themselves
    if (status === 401 && !original._retried && !original.url.includes('/auth/')) {
      original._retried = true;
      try {
        refreshing =
          refreshing ||
          axios.post(`${API_BASE}/auth/refresh`, null, { withCredentials: true }).finally(() => {
            refreshing = null;
          });
        const { data } = await refreshing;
        accessToken = data.data.accessToken;
        original.headers.Authorization = `Bearer ${accessToken}`;
        original.headers['X-Access-Token'] = accessToken;
        return api(original);
      } catch {
        onSessionExpired();
      }
    }
    return Promise.reject(error);
  },
);

/* ── Request de-duplication + micro-cache for GETs ─────────────────────
 * Same idea as axios-cache-interceptor / TanStack Query, kept tiny so it can't
 * fight the retry/refresh interceptors above:
 *  • identical GETs fired at the same time share ONE network call
 *  • an identical GET within 3 s is answered from memory
 *  • any write (POST/PUT/PATCH/DELETE) clears the cache, so data after an
 *    action is always fresh
 *  • file downloads (responseType set) and { cache: false } bypass it
 */
const GET_TTL = 3000;
const inflight = new Map();
const recent = new Map();
const clone = (v) => {
  try { return typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)); }
  catch { return v; }
};
export const clearApiCache = () => recent.clear();

api.interceptors.request.use((config) => {
  if ((config.method || 'get').toLowerCase() !== 'get') clearApiCache();
  return config;
});
api.interceptors.response.use(
  (res) => { if ((res.config?.method || 'get').toLowerCase() !== 'get') clearApiCache(); return res; },
  (err) => { if ((err.config?.method || 'get').toLowerCase() !== 'get') clearApiCache(); return Promise.reject(err); },
);

const rawGet = api.get.bind(api);
api.get = (url, config = {}) => {
  if (config.cache === false || config.responseType || config.signal) return rawGet(url, config);
  const key = `${activeOrgId || ''}|${accessToken ? 'a' : 'g'}|${url}|${JSON.stringify(config.params || {})}`;
  const hit = recent.get(key);
  if (hit && Date.now() - hit.t < GET_TTL) return Promise.resolve({ ...hit.res, data: clone(hit.res.data) });
  if (inflight.has(key)) return inflight.get(key).then((res) => ({ ...res, data: clone(res.data) }));
  const p = rawGet(url, config)
    .then((res) => { recent.set(key, { t: Date.now(), res }); if (recent.size > 200) recent.delete(recent.keys().next().value); return res; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p.then((res) => ({ ...res, data: clone(res.data) }));
};

/** Normalised error message from any API failure. */
export const errMsg = (error, fallback = 'Something went wrong') => {
  if (error?.code === 'ECONNABORTED' || (!error?.response && error?.message === 'Network Error'))
    return 'Could not reach the server. Check your internet and try again.';
  if (error?.response?.status === 429)
    return 'Server is busy — please try again in a moment.';
  return error?.response?.data?.message || error?.message || fallback;
};
