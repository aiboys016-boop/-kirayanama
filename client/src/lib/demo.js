/* Kirayanama demo helpers — personal demo links (/demo?d=petals) show the
   prospect's own PG name across the app. Purely cosmetic, stored locally. */
import { DEMO_LEADS } from './demoLeads';

const KEY = 'kirayanama-demo-pg';
// Set only when the browser entered through /demo (cleared on real login/signup/logout).
export const DEMO_FLAG = 'kirayanama-demo-session';
export const isDemoSession = () => { try { return localStorage.getItem(DEMO_FLAG) === '1'; } catch { return false; } };
export const setDemoSession = (on) => {
  try { on ? localStorage.setItem(DEMO_FLAG, '1') : (localStorage.removeItem(DEMO_FLAG), localStorage.removeItem(KEY)); } catch { /* ignore */ }
};

export function setDemoLead(slug) {
  const lead = slug && DEMO_LEADS[String(slug).toLowerCase()];
  try {
    if (lead) localStorage.setItem(KEY, JSON.stringify({ slug, ...lead }));
  } catch { /* ignore */ }
  return lead || null;
}

export function getDemoLead() {
  if (!isDemoSession()) return null; // never rename a real PG
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

/** Display name for the PG: the prospect's own name in demo links, else settings. */
export function pgDisplayName(fallback = '') {
  return getDemoLead()?.name || fallback;
}

let cfg = null;
export async function getPublicConfig() {
  if (cfg) return cfg;
  try {
    const r = await fetch('/api/public/config', { credentials: 'include' });
    cfg = (await r.json()).data || { demo: false };
  } catch { cfg = { demo: false }; }
  return cfg;
}
