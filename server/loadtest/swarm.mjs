/**
 * Kirayanama SWARM simulation — inspired by MiroFish / CAMEL-AI OASIS.
 *
 * MiroFish builds a "parallel world" of agents with personalities + memory that
 * interact over rounds, then writes a report. We do the same for a PG business:
 * every owner, warden and student is an agent with a persona and memory, acting
 * on the REAL Kirayanama API (harness.js, in-memory DB) round after round.
 * Rule-based personas (no LLM) → free, fast and reproducible.
 *
 * After the rounds it audits the whole database for broken money / data rules
 * and writes loadtest/swarm-report.md.
 *
 *   node loadtest/swarm.mjs [orgs=100] [tenantsPerOrg=15] [rounds=5] [concurrency=60] [seed=7]
 */
import fs from 'fs';

const BASE = process.env.BASE || 'http://localhost:5077';
const [ORGS = 100, TPO = 15, ROUNDS = 5, CONC = 60, SEED = 7] = process.argv.slice(2).map(Number);

// ── deterministic RNG so a failing run can be replayed ──
let s = SEED >>> 0;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const chance = (p) => rnd() < p;

// ── the world ──
const world = JSON.parse(fs.readFileSync(new URL('./world.json', import.meta.url))).slice(0, ORGS);
const PERSONAS = [
  ['punctual', 0.30], // pays by UPI early, rarely complains
  ['late', 0.22],     // pays late / part payment in cash
  ['complainer', 0.15],
  ['social', 0.15],   // lots of visitors
  ['quiet', 0.10],    // only browses
  ['leaver', 0.05],   // gives notice to leave
  ['cheater', 0.03],  // reuses someone else's UTR, snoops other people's data
];
const persona = () => { let x = rnd(), acc = 0; for (const [p, w] of PERSONAS) { acc += w; if (x < acc) return p; } return 'quiet'; };

for (const pg of world) {
  pg.tenants = pg.tenants.slice(0, TPO).map((t) => ({ ...t, persona: persona(), mem: { rents: [], complaints: [], visitors: [], notified: 0, paidUtr: null, gaveNotice: false } }));
  pg.owner.mem = {};
}

// ── metrics ──
const M = { req: 0, byStatus: {}, unexpected: [], lat: [], byAction: {}, security: { probes: 0, blocked: 0, leaks: [] }, events: {} };
const ev = (k, n = 1) => (M.events[k] = (M.events[k] || 0) + n);
const UNEXPECTED_MAX = 40;

async function call(actor, action, method, path, body, expect = [200, 201]) {
  const t0 = performance.now();
  let status = 0, data = null;
  try {
    const r = await fetch(BASE + '/api' + path, {
      method,
      headers: { 'content-type': 'application/json', ...(actor ? { authorization: `Bearer ${actor.token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    status = r.status;
    data = await r.json().catch(() => null);
  } catch (e) { status = 'NETWORK'; data = { message: e.message }; }
  const ms = performance.now() - t0;
  M.req++; M.lat.push(ms);
  M.byStatus[status] = (M.byStatus[status] || 0) + 1;
  const a = (M.byAction[action] ||= { n: 0, ok: 0, ms: 0, codes: {} });
  a.n++; a.ms += ms; a.codes[status] = (a.codes[status] || 0) + 1;
  if (expect.includes(status)) a.ok++;
  else if (M.unexpected.length < UNEXPECTED_MAX) M.unexpected.push({ action, method, path, status, msg: data?.message || data?.error });
  else M.unexpectedOverflow = (M.unexpectedOverflow || 0) + 1;
  return { status, data: data?.data, raw: data };
}

// ── small worker pool so 2,000+ agents act "at the same time" without melting the box ──
async function pool(tasks, n) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, tasks.length) }, async () => { while (i < tasks.length) await tasks[i++](); }));
}

// ════════════════════════ AGENT BRAINS ════════════════════════
const utr = () => String(Math.floor(1e11 + rnd() * 9e11)); // 12-digit UPI ref

async function tenantTurn(pg, t, round) {
  // everyone opens the app: dashboard + bell (what the real client does on open)
  await call(t, 'tenant.open.dashboard', 'GET', '/dashboard/tenant');
  const n = await call(t, 'tenant.open.notifications', 'GET', '/notifications?limit=10');
  t.mem.notified = n.data?.unreadCount ?? t.mem.notified;
  if (chance(0.5)) await call(t, 'tenant.menu', 'GET', '/food-menu');
  if (chance(0.3)) await call(t, 'tenant.read-all', 'PUT', '/notifications/read-all');

  const rents = await call(t, 'tenant.rents', 'GET', '/rents');
  const due = (rents.data?.rents || []).find((r) => r.status !== 'paid' && r.claim?.status !== 'claimed');

  // ── paying rent (zero-fee UPI flow: pay → enter UTR → owner confirms) ──
  const wantsToPay = due && ((t.persona === 'punctual' && round >= 1) || (t.persona === 'late' && round >= 3 && chance(0.6)) || (t.persona === 'social' && chance(0.3)));
  if (wantsToPay) {
    const p = await call(t, 'tenant.pay.start', 'POST', `/rents/${due._id}/pay`);
    const token = p.data?.url?.split('/pay/')[1];
    if (token) {
      const ref = utr();
      const part = t.persona === 'late' && chance(0.5) ? Math.round(due.totalAmount / 2) : undefined;
      const c = await call(null, 'tenant.pay.claim-utr', 'POST', `/public/pay/${token}/claim`, { utr: ref, amount: part });
      if (c.status === 200) { t.mem.paidUtr = ref; ev('upi_claims'); pg.lastUtr = ref; }
    }
  }
  // ── cheater: reuse another tenant's UTR → MUST be refused ──
  if (t.persona === 'cheater' && due && pg.lastUtr && pg.lastUtr !== t.mem.paidUtr) {
    const p = await call(t, 'tenant.pay.start', 'POST', `/rents/${due._id}/pay`);
    const token = p.data?.url?.split('/pay/')[1];
    if (token) {
      M.security.probes++;
      const c = await call(null, 'cheat.reuse-utr', 'POST', `/public/pay/${token}/claim`, { utr: pg.lastUtr }, [409]);
      if (c.status === 409) M.security.blocked++; else M.security.leaks.push({ kind: 'UTR reuse accepted', status: c.status });
    }
  }

  // ── complaints ──
  if ((t.persona === 'complainer' && chance(0.7)) || chance(0.06)) {
    const c = await call(t, 'tenant.complaint.raise', 'POST', '/complaints', {
      title: pick(['Fan not working', 'No hot water', 'WiFi slow', 'Tap leaking', 'Light fused']),
      description: 'Please fix this soon, it has been a problem since yesterday.',
      category: pick(['electricity', 'water', 'wifi', 'maintenance', 'other']), priority: pick(['low', 'medium', 'high']),
    }, [201, 200]);
    if (c.data?.complaint?._id) { t.mem.complaints.push(c.data.complaint._id); ev('complaints_raised'); }
  }
  if (t.mem.complaints.length && chance(0.6)) {
    const mine = await call(t, 'tenant.complaint.list', 'GET', '/complaints');
    for (const c of (mine.data?.complaints || []).filter((x) => x.status === 'resolved' && !x.rating).slice(0, 1)) {
      const r = await call(t, 'tenant.complaint.feedback', 'POST', `/complaints/${c._id}/feedback`, { rating: t.persona === 'complainer' ? 2 : 5, feedback: 'ok' });
      if (r.status === 200) ev('feedback_given');
    }
  }

  // ── visitors ──
  if ((t.persona === 'social' && chance(0.7)) || chance(0.05)) {
    const v = await call(t, 'tenant.visitor.register', 'POST', '/visitors', {
      visitorName: pick(['Rahul', 'Priya', 'Papa', 'Mummy', 'Amit']), visitorPhone: `98${String(Math.floor(rnd() * 1e8)).padStart(8, '0')}`,
      purpose: 'Meeting', expectedDateTime: new Date(Date.now() + 3600e3).toISOString(),
    }, [201]);
    if (v.data?.visitor?._id) { t.mem.visitors.push(v.data.visitor._id); ev('visitors_registered'); }
  }

  // ── notice to leave ──
  if (t.persona === 'leaver' && !t.mem.gaveNotice && round >= 2) {
    const r = await call(t, 'tenant.give-notice', 'POST', '/tenants/me/notice', { reason: 'Course finished' });
    if (r.status === 200) { t.mem.gaveNotice = true; ev('leave_notices'); }
  }

  // ── cheater snooping (role + same-org privacy) ──
  if (t.persona === 'cheater') {
    const other = pick(pg.tenants.filter((x) => x !== t && x.mem.complaints.length));
    if (other) {
      M.security.probes++;
      const r = await call(t, 'cheat.read-neighbour-complaint', 'GET', `/complaints/${other.mem.complaints[0]}`, null, [403, 404]);
      if ([403, 404].includes(r.status)) M.security.blocked++; else M.security.leaks.push({ kind: 'tenant read another tenant complaint', status: r.status });
    }
    M.security.probes++;
    const n = await call(t, 'cheat.post-notice', 'POST', '/notices', { title: 'Free rent!', content: 'lol', targetAudience: 'all' }, [403]);
    if (n.status === 403) M.security.blocked++; else M.security.leaks.push({ kind: 'tenant posted notice', status: n.status });
    M.security.probes++;
    const l = await call(t, 'cheat.list-all-tenants', 'GET', '/tenants', null, [403]);
    if (l.status === 403) M.security.blocked++; else M.security.leaks.push({ kind: 'tenant listed all tenants', status: l.status });
  }
}

async function staffTurn(pg, st) {
  await call(st, 'staff.open.dashboard', 'GET', '/dashboard/staff');
  await call(st, 'staff.open.notifications', 'GET', '/notifications?limit=10');
  const mine = await call(st, 'staff.complaints', 'GET', '/complaints?limit=50');
  for (const c of mine.data?.complaints || []) {
    if (c.status === 'assigned') {
      const r = await call(st, 'staff.complaint.start', 'PUT', `/complaints/${c._id}/status`, { status: 'in_progress', note: 'On it' });
      if (r.status === 200) ev('complaints_started');
    } else if (c.status === 'in_progress' && chance(0.8)) {
      const r = await call(st, 'staff.complaint.resolve', 'PUT', `/complaints/${c._id}/status`, { status: 'resolved', note: 'Fixed' });
      if (r.status === 200) ev('complaints_resolved');
    }
  }
  const vis = await call(st, 'staff.visitors', 'GET', '/visitors?limit=50');
  for (const v of vis.data?.visitors || []) {
    if (v.status === 'expected' && chance(0.8)) { const r = await call(st, 'staff.visitor.check-in', 'PUT', `/visitors/${v._id}/check-in`, null, [200, 422]); if (r.status === 200) ev('visitor_checkins'); }
    else if (v.status === 'checked_in' && chance(0.7)) { const r = await call(st, 'staff.visitor.check-out', 'PUT', `/visitors/${v._id}/check-out`, null, [200, 422]); if (r.status === 200) ev('visitor_checkouts'); }
  }
  // staff must NOT be able to touch money
  M.security.probes++;
  const anyRent = pg.tenants[0]?.mem?.rents?.[0] || pg.owner.mem.someRent;
  if (anyRent) {
    const r = await call(st, 'cheat.staff-mark-paid', 'PUT', `/rents/${anyRent}/mark-paid`, { method: 'cash' }, [403]);
    if (r.status === 403) M.security.blocked++; else M.security.leaks.push({ kind: 'staff marked rent paid', status: r.status });
  } else M.security.probes--;
}

async function ownerTurn(pg, round, other) {
  const o = pg.owner;
  await call(o, 'owner.open.today', 'GET', '/dashboard/today');
  await call(o, 'owner.open.notifications', 'GET', '/notifications?limit=10');
  if (chance(0.4)) await call(o, 'owner.open.admin-dashboard', 'GET', '/dashboard/admin');

  // assign pending complaints to wardens (round-robin)
  const pend = await call(o, 'owner.complaints.pending', 'GET', '/complaints?status=pending&limit=50');
  let k = 0;
  for (const c of pend.data?.complaints || []) {
    const st = pg.staff[k++ % pg.staff.length];
    const r = await call(o, 'owner.complaint.assign', 'PUT', `/complaints/${c._id}/assign`, { staffId: st.id });
    if (r.status === 200) ev('complaints_assigned');
  }

  // confirm UPI claims (owner checked his UPI app)
  const claims = await call(o, 'owner.rents.claims', 'GET', '/rents?claim=claimed&limit=50');
  for (const r of claims.data?.rents || []) {
    if (chance(0.9)) { const x = await call(o, 'owner.claim.confirm', 'PUT', `/rents/${r._id}/claim/confirm`); if (x.status === 200) ev('upi_confirmed'); }
    else { const x = await call(o, 'owner.claim.reject', 'PUT', `/rents/${r._id}/claim/reject`, { note: 'Not in my UPI app' }); if (x.status === 200) ev('upi_rejected'); }
  }

  // cash collection — and the classic slow-network DOUBLE TAP on the same bill
  const pending = await call(o, 'owner.rents.unpaid', 'GET', `/rents?limit=50&page=${1 + (round % 2)}`);
  const list = (pending.data?.rents || []).filter((r) => r.status !== 'paid' && r.claim?.status !== 'claimed');
  if (list[0]) o.mem.someRent = list[0]._id;
  for (const r of list.slice(0, 2)) {
    const part = chance(0.3) ? Math.round((r.totalAmount - (r.amountPaid || 0)) / 2) : undefined;
    const x = await call(o, 'owner.cash.mark-paid', 'PUT', `/rents/${r._id}/mark-paid`, { method: 'cash', amount: part });
    if (x.status === 200) ev('cash_collected');
  }
  const dbl = list[2];
  if (dbl) {
    ev('double_taps');
    const [a, b] = await Promise.all([
      call(o, 'owner.cash.double-tap', 'PUT', `/rents/${dbl._id}/mark-paid`, { method: 'cash' }, [200, 409]),
      call(o, 'owner.cash.double-tap', 'PUT', `/rents/${dbl._id}/mark-paid`, { method: 'cash' }, [200, 409]),
    ]);
    if (a.status === 200 && b.status === 200) ev('double_tap_both_accepted');
  }

  if (round === 1) {
    const x = await call(o, 'owner.notice.post', 'POST', '/notices', { title: 'Water tank cleaning', content: 'No water 10am-12pm on Sunday.', targetAudience: 'all' }, [201, 200]);
    if (x.status < 300) ev('notices_posted');
  }

  // ── cross-PG isolation probes: owner A pokes PG B's records by id ──
  if (other) {
    const victimRent = other.owner.mem.someRent;
    const victimComplaint = other.tenants.find((t) => t.mem.complaints.length)?.mem.complaints[0];
    if (victimRent) {
      M.security.probes++;
      const r = await call(o, 'cheat.cross-pg-mark-paid', 'PUT', `/rents/${victimRent}/mark-paid`, { method: 'cash' }, [404]);
      if (r.status === 404) M.security.blocked++; else M.security.leaks.push({ kind: 'owner paid ANOTHER PG rent', status: r.status });
      M.security.probes++;
      const g = await call(o, 'cheat.cross-pg-read-rent', 'GET', `/rents/${victimRent}`, null, [404]);
      if (g.status === 404) M.security.blocked++; else M.security.leaks.push({ kind: 'owner read ANOTHER PG rent', status: g.status });
    }
    if (victimComplaint) {
      M.security.probes++;
      const r = await call(o, 'cheat.cross-pg-assign', 'PUT', `/complaints/${victimComplaint}/assign`, { staffId: pg.staff[0].id }, [404]);
      if (r.status === 404) M.security.blocked++; else M.security.leaks.push({ kind: 'owner assigned ANOTHER PG complaint', status: r.status });
    }
    M.security.probes++;
    const t = await call(o, 'cheat.cross-pg-read-tenant', 'GET', `/tenants/${other.tenants[0].id}`, null, [404]);
    if (t.status === 404) M.security.blocked++; else M.security.leaks.push({ kind: 'owner read ANOTHER PG tenant', status: t.status });
  }
}

// ════════════════════════ RUN ════════════════════════
const stats = async (reset) => (await fetch(`${BASE}/__stats${reset ? '?reset=1' : ''}`)).json();
await stats(true);
const T0 = performance.now();
const census = {};
for (const pg of world) for (const t of pg.tenants) census[t.persona] = (census[t.persona] || 0) + 1;
console.log(`🌍 World: ${world.length} PGs · ${world.length} owners · ${world.reduce((a, p) => a + p.staff.length, 0)} wardens · ${world.reduce((a, p) => a + p.tenants.length, 0)} students`);
console.log('🎭 Personas:', JSON.stringify(census));

const roundLog = [];
for (let round = 0; round < ROUNDS; round++) {
  const r0 = performance.now(); const q0 = M.req;
  const tasks = [];
  world.forEach((pg, i) => {
    for (const t of pg.tenants) tasks.push(() => tenantTurn(pg, t, round));
    for (const st of pg.staff) tasks.push(() => staffTurn(pg, st));
    tasks.push(() => ownerTurn(pg, round, world[(i + 1) % world.length] !== pg ? world[(i + 1) % world.length] : null));
  });
  for (let i = tasks.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [tasks[i], tasks[j]] = [tasks[j], tasks[i]]; } // everyone mixed together
  await pool(tasks, CONC);
  const sec = (performance.now() - r0) / 1000;
  roundLog.push({ round: round + 1, requests: M.req - q0, seconds: +sec.toFixed(1) });
  console.log(`  ⏱  Day ${round + 1}: ${M.req - q0} requests in ${sec.toFixed(1)}s`);
}
const total = (performance.now() - T0) / 1000;
const st = await stats(false);
const audit = await (await fetch(`${BASE}/__audit`)).json();

M.lat.sort((a, b) => a - b);
const q = (p) => Math.round(M.lat[Math.floor(M.lat.length * p)] || 0);
const fiveXX = Object.entries(M.byStatus).filter(([k]) => String(k).startsWith('5') || k === 'NETWORK').reduce((a, [, v]) => a + v, 0);
const r429 = M.byStatus[429] || 0;
const summary = {
  world: { pgs: world.length, students: world.reduce((a, p) => a + p.tenants.length, 0), rounds: ROUNDS, concurrency: CONC, seed: SEED },
  requests: M.req, seconds: +total.toFixed(1), reqPerSec: Math.round(M.req / total), byStatus: M.byStatus,
  latencyMs: { p50: q(0.5), p95: q(0.95), p99: q(0.99) },
  serverErrors5xx: fiveXX, tooManyRequests429: r429, unexpected: M.unexpected.length + (M.unexpectedOverflow || 0),
  security: { probes: M.security.probes, blocked: M.security.blocked, leaks: M.security.leaks.length },
  events: M.events, dbOps: st.ops, dbOpsPerReq: +(st.ops / st.req).toFixed(1), audit,
};
console.log(JSON.stringify(summary, null, 1));

// heaviest actions by DB ops (from harness route meter)
const routes = Object.entries(st.byRoute).map(([k, v]) => ({ route: k, n: v.n, ops: +(v.ops / v.n).toFixed(1), cpuMs: +(v.cpuUs / v.n / 1000).toFixed(1) })).sort((a, b) => b.ops - a.ops);

// ── MiroFish-style report ──
const pass = fiveXX === 0 && r429 === 0 && M.security.leaks.length === 0 && audit.ok && M.unexpected.length === 0;
const md = [
  `# Kirayanama Swarm Report ${pass ? '✅' : '❌'}`, '',
  `Simulated **${summary.world.pgs} PGs · ${summary.world.pgs} owners · ${summary.world.pgs * 2} wardens · ${summary.world.students} students** for **${ROUNDS} days** on the real API (in-memory DB, seed ${SEED}).`, '',
  '## Verdict',
  `| Check | Result |`, `|---|---|`,
  `| Server errors (5xx) | ${fiveXX === 0 ? '✅ 0' : '❌ ' + fiveXX} |`,
  `| "Too many requests" (429) | ${r429 === 0 ? '✅ 0' : '❌ ' + r429} |`,
  `| Unexpected responses | ${summary.unexpected === 0 ? '✅ 0' : '❌ ' + summary.unexpected} |`,
  `| Security probes blocked | ${M.security.leaks.length === 0 ? '✅' : '❌'} ${M.security.blocked}/${M.security.probes} |`,
  `| Money & data audit | ${audit.ok ? '✅ clean' : '❌ ' + Object.keys(audit.issues).join(', ')} |`,
  `| Requests | ${M.req} in ${summary.seconds}s (${summary.reqPerSec}/s), p50 ${summary.latencyMs.p50} ms · p95 ${summary.latencyMs.p95} ms |`, '',
  '## What the agents did', '| Event | Count |', '|---|---|', ...Object.entries(M.events).map(([k, v]) => `| ${k} | ${v} |`), '',
  '## Personas', '| Persona | Students |', '|---|---|', ...Object.entries(census).map(([k, v]) => `| ${k} | ${v} |`), '',
  '## Days', '| Day | Requests | Seconds |', '|---|---|---|', ...roundLog.map((r) => `| ${r.round} | ${r.requests} | ${r.seconds} |`), '',
  '## Heaviest routes (DB ops per call)', '| Route | Calls | DB ops | CPU ms |', '|---|---|---|---|', ...routes.slice(0, 12).map((r) => `| ${r.route} | ${r.n} | ${r.ops} | ${r.cpuMs} |`), '',
  '## Audit totals', '```json', JSON.stringify(audit, null, 1), '```',
  ...(M.unexpected.length ? ['', '## Unexpected responses (samples)', '```json', JSON.stringify(M.unexpected.slice(0, 20), null, 1), '```'] : []),
  ...(M.security.leaks.length ? ['', '## Security leaks', '```json', JSON.stringify(M.security.leaks, null, 1), '```'] : []),
].join('\n');
fs.writeFileSync(new URL('./swarm-report.md', import.meta.url), md);
console.log(pass ? '\n✅ SWARM PASS' : '\n❌ SWARM FOUND PROBLEMS — see loadtest/swarm-report.md');
process.exit(pass ? 0 : 1);
