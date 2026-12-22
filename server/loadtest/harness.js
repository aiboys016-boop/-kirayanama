/**
 * Scale harness — 100 PGs · 10,000 students · 200 staff on an in-memory MongoDB.
 * Runs the REAL app and meters every request: DB operations (what Atlas Free
 * caps at 100/s) and CPU time (what Render Free caps at 0.1 CPU).
 * Never touches the live Atlas database.
 *
 *   node loadtest/harness.js            → seeds, listens on :5077, writes tokens.json
 *   GET /__stats  (optional ?reset=1)   → counters
 */
import 'dotenv/config';
process.env.NODE_ENV = 'development';
process.env.JWT_ACCESS_SECRET ||= 'loadtest-access-secret-0123456789abcdef';
process.env.JWT_REFRESH_SECRET ||= 'loadtest-refresh-secret-0123456789abcdef';
delete process.env.MONGO_URI;

import fs from 'fs';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';

const ORGS = Number(process.env.ORGS || 100);
const TENANTS_PER_ORG = Number(process.env.TPO || 100);
const STAFF_PER_ORG = Number(process.env.SPO || 2);
const NOTIFS_PER_USER = Number(process.env.NPU || 5);

const mem = await MongoMemoryServer.create();
await mongoose.connect(mem.getUri('kirayanama'));

// ── meter DB operations (each find/populate/update/aggregate/count = 1 op) ──
const stats = { ops: 0, req: 0, byRoute: {} };
mongoose.set('debug', () => { stats.ops += 1; });

const { default: app } = await import('../src/app.js');
const { default: User } = await import('../src/models/User.js');
const { default: Organization } = await import('../src/models/Organization.js');
const { default: Room } = await import('../src/models/Room.js');
const { default: Rent } = await import('../src/models/Rent.js');
const { default: Notification } = await import('../src/models/Notification.js');
const { default: Complaint } = await import('../src/models/Complaint.js');
const { default: FoodMenu } = await import('../src/models/FoodMenu.js');
const { runWithTenant } = await import('../src/lib/tenantContext.js');
const { DEFAULT_STAFF_PERMISSIONS } = await import('../src/lib/permissions.js');

// ── seed ──
const t0 = Date.now();
const hash = await bcrypt.hash('Tenant@123', 10);
const now = new Date();
const month = now.getMonth() + 1, year = now.getFullYear();
const day = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
const tokens = { owners: [], staff: [], tenants: [] };
const world = []; // per-PG map for the swarm simulation
const sign = (u) => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_ACCESS_SECRET, { expiresIn: '1d' });
mongoose.set('debug', false);

for (let o = 0; o < ORGS; o++) {
  const org = await Organization.create({
    name: `PG ${o + 1}`, slug: `pg-${o + 1}`,
    subscription: { planId: 'pro', status: 'trialing', cycle: 'monthly', trialEndsAt: new Date(Date.now() + 30 * 864e5) },
  });
  await runWithTenant(org._id, async () => {
    const [owner] = await User.insertMany([{ name: `Owner ${o + 1}`, email: `owner${o + 1}@lt.in`, phone: `90${String(o).padStart(8, '0')}`, password: hash, role: 'admin', orgId: org._id }]);
    const rooms = await Room.insertMany(Array.from({ length: TENANTS_PER_ORG / 4 }, (_, r) => ({
      roomNumber: String(101 + r), floor: Math.floor(r / 10), roomType: 'dormitory', capacity: 4, currentOccupancy: 4, rentAmount: 6000, status: 'occupied', orgId: org._id,
    })));
    const staff = await User.insertMany(Array.from({ length: STAFF_PER_ORG }, (_, s) => ({
      name: `Staff ${o}-${s}`, email: `s${o}-${s}@lt.in`, phone: `80${String(o * 10 + s).padStart(8, '0')}`, password: hash, role: 'staff', orgId: org._id,
      staffProfile: { designation: 'Warden', status: 'active', permissions: DEFAULT_STAFF_PERMISSIONS },
    })));
    const tenants = await User.insertMany(Array.from({ length: TENANTS_PER_ORG }, (_, t) => ({
      name: `Student ${o}-${t}`, email: `t${o}-${t}@lt.in`, phone: `7${String(o * 1000 + t).padStart(9, '0')}`, password: hash, role: 'tenant', orgId: org._id,
      tenantProfile: { roomId: rooms[Math.floor(t / 4)]._id, status: 'active', joiningDate: new Date(year, 0, 1), policeVerification: 'pending' },
    })));
    await Rent.insertMany(tenants.map((t, i) => ({
      tenantId: t._id, roomId: t.tenantProfile.roomId, month, year, rentAmount: 6000, totalAmount: 6000,
      status: i % 3 === 0 ? 'paid' : 'pending', amountPaid: i % 3 === 0 ? 6000 : 0, dueDate: new Date(year, month - 1, 10), orgId: org._id,
    })));
    await Notification.insertMany([owner, ...staff, ...tenants].flatMap((u) => Array.from({ length: NOTIFS_PER_USER }, (_, n) => ({
      userId: u._id, title: `Notice ${n}`, message: 'Rent due on 10th. Please pay on time.', isRead: n > 1, orgId: org._id,
    }))));
    await Complaint.insertMany(Array.from({ length: 10 }, (_, c) => ({
      tenantId: tenants[c]._id, title: `Fan issue ${c}`, description: 'Fan not working properly', category: 'electricity', priority: 'medium', status: 'pending', orgId: org._id,
    })));
    await FoodMenu.create({ date: new Date(year, month - 1, now.getDate()), day, breakfast: 'Poha', lunch: 'Dal Rice', snacks: 'Tea', dinner: 'Roti Sabzi', orgId: org._id });
    tokens.owners.push(sign(owner));
    staff.forEach((s) => tokens.staff.push(sign(s)));
    tenants.forEach((t) => tokens.tenants.push(sign(t)));
    world.push({
      orgId: String(org._id),
      owner: { id: String(owner._id), token: sign(owner) },
      staff: staff.map((s) => ({ id: String(s._id), token: sign(s) })),
      tenants: tenants.map((t) => ({ id: String(t._id), token: sign(t) })),
    });
  });
}
fs.writeFileSync(new URL('./tokens.json', import.meta.url), JSON.stringify(tokens));
fs.writeFileSync(new URL('./world.json', import.meta.url), JSON.stringify(world));

const counts = {};
for (const name of mongoose.connection.modelNames()) counts[name] = await mongoose.model(name).estimatedDocumentCount();
const dbStats = await mongoose.connection.db.stats();
console.log(`SEEDED in ${((Date.now() - t0) / 1000).toFixed(1)}s →`, JSON.stringify(counts));
console.log(`DB SIZE (Atlas counts uncompressed data + indexes): data=${(dbStats.dataSize / 1048576).toFixed(1)}MB indexes=${(dbStats.indexSize / 1048576).toFixed(1)}MB`);

// ── meter + serve ──
mongoose.set('debug', () => { stats.ops += 1; });
const outer = express();
let cpu0 = process.cpuUsage();
outer.get('/__stats', (req, res) => {
  const c = process.cpuUsage(cpu0);
  const out = { ...stats, cpuMs: Math.round((c.user + c.system) / 1000), rssMB: Math.round(process.memoryUsage().rss / 1048576) };
  if (req.query.reset) { stats.ops = 0; stats.req = 0; stats.byRoute = {}; cpu0 = process.cpuUsage(); }
  res.json(out);
});

// ── /__audit: data-integrity invariants checked straight in the DB (unscoped) ──
outer.get('/__audit', async (_req, res) => {
  mongoose.set('debug', false);
  try {
    const M = (n) => mongoose.model(n);
    const users = new Map((await M('User').find({}).select('orgId role').lean()).map((u) => [String(u._id), u]));
    const orgOf = (id) => String(users.get(String(id))?.orgId || 'none');
    const issues = {};
    const bad = (k, detail) => { (issues[k] ||= { count: 0, samples: [] }).count += 1; if (issues[k].samples.length < 3) issues[k].samples.push(detail); };

    const pays = {};
    for (const p of await M('Payment').find({}).lean()) pays[String(p.rentId)] = (pays[String(p.rentId)] || 0) + p.amount;
    let rentsPaid = 0, rentsPart = 0;
    for (const r of await M('Rent').find({}).lean()) {
      const sumP = (r.payments || []).reduce((a, p) => a + p.amount, 0);
      if (r.status === 'paid') rentsPaid++; else if (r.amountPaid > 0) rentsPart++;
      if (r.amountPaid > r.totalAmount) bad('rent_overpaid', { rent: r._id, paid: r.amountPaid, total: r.totalAmount });
      if ((r.status === 'paid') !== (r.amountPaid >= r.totalAmount)) bad('rent_status_mismatch', { rent: r._id, status: r.status, paid: r.amountPaid });
      if ((r.payments || []).length && sumP !== r.amountPaid) bad('rent_payments_sum_mismatch', { rent: r._id, sumP, amountPaid: r.amountPaid });
      const seededPaid = !(r.payments || []).length ? r.amountPaid : 0;
      if ((pays[String(r._id)] || 0) + seededPaid !== r.amountPaid) bad('payment_records_mismatch(double-count)', { rent: r._id, paymentDocs: pays[String(r._id)] || 0, amountPaid: r.amountPaid });
      if (orgOf(r.tenantId) !== String(r.orgId)) bad('rent_cross_org', { rent: r._id });
    }
    let resolved = 0, complaints = 0;
    for (const c of await M('Complaint').find({}).lean()) {
      complaints++;
      if (orgOf(c.tenantId) !== String(c.orgId)) bad('complaint_cross_org', { c: c._id });
      if (c.assignedStaffId && orgOf(c.assignedStaffId) !== String(c.orgId)) bad('complaint_staff_other_org', { c: c._id });
      if (c.status === 'resolved') { resolved++; if (!c.resolvedAt) bad('resolved_without_time', { c: c._id }); }
      if (['assigned', 'in_progress', 'resolved'].includes(c.status) && c.status !== 'resolved' && !c.assignedStaffId) bad('assigned_without_staff', { c: c._id });
    }
    let visitors = 0;
    for (const v of await M('Visitor').find({}).lean()) {
      visitors++;
      if (orgOf(v.tenantId) !== String(v.orgId)) bad('visitor_cross_org', { v: v._id });
      if (v.status === 'checked_out' && (!v.entryTime || !v.exitTime)) bad('checkout_without_times', { v: v._id });
    }
    let notifs = 0;
    for (const n of await M('Notification').find({}).select('userId orgId').lean()) {
      notifs++;
      if (orgOf(n.userId) !== String(n.orgId)) bad('notification_leaked_to_other_org', { n: n._id, user: n.userId, orgId: n.orgId });
    }
    let notices = 0;
    for (const t of await M('User').find({ role: 'tenant', 'tenantProfile.notice.givenAt': { $ne: null } }).select('tenantProfile.notice tenantProfile.moveOutDate').lean()) {
      notices++;
      if (!t.tenantProfile?.moveOutDate) bad('notice_without_moveout_date', { t: t._id });
    }
    res.json({ ok: Object.keys(issues).length === 0, issues, totals: { rentsPaid, rentsPart, complaints, resolved, visitors, notifs, leaveNotices: notices, settingsDocs: await M('Settings').countDocuments({}) } });
  } catch (e) { res.status(500).json({ error: e.message }); }
  finally { mongoose.set('debug', () => { stats.ops += 1; }); }
});
outer.use((req, res, next) => {
  const ops0 = stats.ops; const c0 = process.cpuUsage();
  res.on('finish', () => {
    stats.req += 1;
    const key = `${req.method} ${req.originalUrl.split('?')[0].replace(/[0-9a-f]{24}/g, ':id')}`;
    const r = (stats.byRoute[key] ||= { n: 0, ops: 0, cpuUs: 0 });
    const c = process.cpuUsage(c0);
    r.n += 1; r.ops += stats.ops - ops0; r.cpuUs += c.user + c.system;
  });
  next();
});
outer.use(app);
outer.listen(5077, () => console.log('HARNESS READY on :5077'));
