/* Kirayanama demo helpers — personal demo links (/demo?d=petals) show the
   prospect's own PG name across the app. Purely cosmetic, stored locally. */
import { DEMO_LEADS } from './demoLeads';

const KEY = 'kirayanama-demo-pg';

export function setDemoLead(slug) {
  const lead = slug && DEMO_LEADS[String(slug).toLowerCase()];
  try {
    if (lead) localStorage.setItem(KEY, JSON.stringify({ slug, ...lead }));
  } catch { /* ignore */ }
  return lead || null;
}

export function getDemoLead() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

/** Display name for the PG: the prospect's own name in demo links, else settings. */
export function pgDisplayName(fallback = 'Shivalik Girls PG') {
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
