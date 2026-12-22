// Pass 2 — concurrent realistic sessions. Usage: node load.mjs [concurrency] [seconds]
import fs from 'fs';
const BASE = 'http://localhost:5077';
const C = Number(process.argv[2] || 50), SECS = Number(process.argv[3] || 30);
const tok = JSON.parse(fs.readFileSync(new URL('./tokens.json', import.meta.url)));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SESS = {
  tenant: ['/auth/me', '/dashboard/tenant', '/notifications?limit=10', '/food-menu', '/rents', '/notifications?limit=10'],
  staff: ['/auth/me', '/dashboard/staff', '/notifications?limit=10', '/complaints', '/visitors'],
  owner: ['/auth/me', '/dashboard/today', '/billing', '/notifications?limit=10', '/tenants', '/rents'],
};
const lat = []; let ok = 0, err = 0, sessions = 0; const errs = {};
const end = Date.now() + SECS * 1000;
await fetch(BASE + '/__stats?reset=1');
async function worker() {
  while (Date.now() < end) {
    const r = Math.random();
    const role = r < 0.85 ? 'tenant' : r < 0.95 ? 'staff' : 'owner';
    const t = pick(role === 'tenant' ? tok.tenants : role === 'staff' ? tok.staff : tok.owners);
    for (const ep of SESS[role]) {
      const s = performance.now();
      try {
        const res = await fetch(BASE + '/api' + ep, { headers: { Authorization: 'Bearer ' + t } });
        await res.arrayBuffer();
        if (res.status === 200) ok++; else { err++; errs[`${res.status} ${ep}`] = (errs[`${res.status} ${ep}`] || 0) + 1; }
      } catch (e) { err++; errs[e.message] = (errs[e.message] || 0) + 1; }
      lat.push(performance.now() - s);
    }
    sessions++;
  }
}
const t0 = Date.now();
await Promise.all(Array.from({ length: C }, worker));
const dur = (Date.now() - t0) / 1000;
const st = await (await fetch(BASE + '/__stats')).json();
lat.sort((a, b) => a - b);
const p = (q) => lat[Math.min(lat.length - 1, Math.floor(lat.length * q))].toFixed(0);
const out = {
  concurrency: C, seconds: +dur.toFixed(1), sessions, requests: ok + err, errors: err,
  reqPerSec: +((ok + err) / dur).toFixed(0), sessionsPerSec: +(sessions / dur).toFixed(1),
  latencyMs: { p50: +p(0.5), p95: +p(0.95), p99: +p(0.99) },
  dbOpsPerSec: +(st.ops / dur).toFixed(0), dbOpsPerSession: +(st.ops / sessions).toFixed(1),
  cpuMsPerSession: +(st.cpuMs / sessions).toFixed(1), cpuCoresUsed: +(st.cpuMs / 1000 / dur).toFixed(2), rssMB: st.rssMB,
};
console.log(JSON.stringify(out, null, 1));
if (err) console.log('errors:', errs);
