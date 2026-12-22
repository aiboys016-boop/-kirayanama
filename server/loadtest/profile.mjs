// Pass 1 — sequential profiling: real cost of each screen (DB ops + CPU ms).
import fs from 'fs';
const BASE = 'http://localhost:5077';
const tok = JSON.parse(fs.readFileSync(new URL('./tokens.json', import.meta.url)));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const get = (p, t) => fetch(BASE + '/api' + p, { headers: { Authorization: 'Bearer ' + t } }).then(async (r) => { await r.arrayBuffer(); return r.status; });

const PLAN = [
  ['tenant', ['/auth/me', '/dashboard/tenant', '/notifications?limit=10', '/rents', '/food-menu', '/complaints', '/notices']],
  ['staff', ['/auth/me', '/dashboard/staff', '/complaints', '/visitors', '/notifications?limit=10']],
  ['owner', ['/auth/me', '/dashboard/today', '/dashboard/admin', '/billing', '/notifications?limit=10', '/tenants', '/rooms', '/rents', '/food-menu', '/complaints']],
];
const pool = { tenant: tok.tenants, staff: tok.staff, owner: tok.owners };

await fetch(BASE + '/__stats?reset=1');
const bad = {};
for (const [role, eps] of PLAN) for (const ep of eps) for (let i = 0; i < 25; i++) {
  const st = await get(ep, pick(pool[role]));
  if (st !== 200) bad[`${role} ${ep}`] = st;
}
// logins (bcrypt) — 10 real password logins
for (let i = 0; i < 10; i++) {
  await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `t${i}-${i}@lt.in`, password: 'Tenant@123' }) }).then((r) => r.arrayBuffer());
}
const s = await (await fetch(BASE + '/__stats')).json();
const rows = Object.entries(s.byRoute).map(([k, v]) => ({ route: k, n: v.n, opsPerReq: +(v.ops / v.n).toFixed(1), cpuMsPerReq: +(v.cpuUs / v.n / 1000).toFixed(1) }))
  .sort((a, b) => b.cpuMsPerReq - a.cpuMsPerReq);
console.table(rows);
console.log('non-200:', bad);
fs.writeFileSync(new URL('./profile.json', import.meta.url), JSON.stringify(rows));
