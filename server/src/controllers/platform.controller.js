/**
 * Platform (seller) console — for the people who SELL Kirayanama, not for PG owners.
 * Access: logged-in users whose email is in PLATFORM_ADMIN_EMAILS (comma-separated).
 * Lists every PG, its plan / trial / expiry and size, and lets the seller activate
 * a plan after receiving UPI, extend a trial, suspend a PG or reset the owner password.
 */
import crypto from 'node:crypto';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import Room from '../models/Room.js';
import Rent from '../models/Rent.js';
import { ApiError, asyncHandler } from '../middleware/error.middleware.js';
import { PLANS, getPlan, planPrice } from '../lib/plans.js';
import { subscriptionState, invalidateOrgCache } from '../middleware/subscription.middleware.js';
import { runWithTenant } from '../lib/tenantContext.js';
import { DEMO_ORG_SLUG } from '../services/payment.service.js';

export const platformEmails = () =>
  String(process.env.PLATFORM_ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
export const isPlatformAdmin = (user) => !!user?.email && platformEmails().includes(String(user.email).toLowerCase());

/** Gate + drop the caller's own org scope so we can see all PGs. */
export const requirePlatform = (req, _res, next) => {
  if (!isPlatformAdmin(req.user)) return next(new ApiError(403, 'Platform access only'));
  return runWithTenant(null, next);
};

const daysLeft = (d) => (d ? Math.ceil((+new Date(d) - Date.now()) / 86400000) : null);

/** GET /api/platform/orgs */
export const listOrgs = asyncHandler(async (_req, res) => {
  const orgs = await Organization.find().sort({ createdAt: -1 }).lean();
  const ids = orgs.map((o) => o._id);
  const [owners, tenants, rooms, paid] = await Promise.all([
    User.find({ orgId: { $in: ids }, role: 'admin' }).sort({ createdAt: 1 }).select('orgId name email phone lastLoginAt updatedAt').lean(),
    User.aggregate([{ $match: { orgId: { $in: ids }, role: 'tenant', 'tenantProfile.status': 'active' } }, { $group: { _id: '$orgId', n: { $sum: 1 } } }]).option({ skipTenant: true }),
    Room.aggregate([{ $match: { orgId: { $in: ids } } }, { $group: { _id: '$orgId', rooms: { $sum: 1 }, beds: { $sum: '$capacity' } } }]).option({ skipTenant: true }),
    Rent.aggregate([{ $match: { orgId: { $in: ids }, status: 'paid', paidAt: { $gte: new Date(Date.now() - 30 * 86400000) } } }, { $group: { _id: '$orgId', n: { $sum: 1 } } }]).option({ skipTenant: true }),
  ]);
  const by = (arr) => Object.fromEntries(arr.map((x) => [String(x._id), x]));
  const t = by(tenants); const r = by(rooms); const p = by(paid);
  const ownerOf = {};
  for (const u of owners) if (!ownerOf[u.orgId]) ownerOf[u.orgId] = u;

  const rows = orgs.map((o) => {
    const sub = o.subscription || {};
    const state = o.isActive === false ? 'suspended' : subscriptionState(o);
    const until = sub.status === 'trialing' ? sub.trialEndsAt : sub.currentPeriodEnd;
    const id = String(o._id);
    return {
      id, name: o.name, slug: o.slug, createdAt: o.createdAt, demo: o.slug === DEMO_ORG_SLUG, own: !!ownerOf[String(o._id)] && platformEmails().includes(String(ownerOf[String(o._id)].email).toLowerCase()),
      owner: ownerOf[id] ? { name: ownerOf[id].name, email: ownerOf[id].email, phone: ownerOf[id].phone || o.phone || '' } : null,
      plan: getPlan(sub.planId)?.name || sub.planId, planId: sub.planId, status: sub.status, state,
      until, daysLeft: daysLeft(until),
      rooms: r[id]?.rooms || 0, beds: r[id]?.beds || 0, tenants: t[id]?.n || 0, rentsPaid30d: p[id]?.n || 0,
    };
  });
  const real = rows.filter((x) => !x.demo && !x.own);
  const mrr = real.filter((x) => x.state === 'active' && x.status === 'active')
    .reduce((s, x) => s + (getPlan(x.planId)?.priceMonthly || 0), 0);
  res.json({
    success: true,
    data: {
      orgs: rows,
      totals: {
        pgs: real.length,
        paying: real.filter((x) => x.status === 'active' && x.state === 'active').length,
        trial: real.filter((x) => x.state === 'trialing').length,
        expired: real.filter((x) => x.state === 'expired').length,
        tenants: real.reduce((s, x) => s + x.tenants, 0),
        mrr,
      },
      plans: PLANS.map((pl) => ({ id: pl.id, name: pl.name, priceMonthly: pl.priceMonthly, priceYearly: pl.priceYearly })),
    },
  });
});

/** PUT /api/platform/orgs/:id/plan { planId, months } — activate after receiving payment. */
export const setPlan = asyncHandler(async (req, res) => {
  const { planId, months = 1, note = '' } = req.body;
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) throw new ApiError(422, 'Unknown plan');
  const m = Number(months);
  if (!Number.isInteger(m) || m < 1 || m > 36) throw new ApiError(422, 'Months must be 1–36');
  const org = await Organization.findById(req.params.id);
  if (!org) throw new ApiError(404, 'PG not found');
  const sub = org.subscription;
  const base = sub.status === 'active' && sub.currentPeriodEnd && +sub.currentPeriodEnd > Date.now() ? new Date(sub.currentPeriodEnd) : new Date();
  base.setMonth(base.getMonth() + m);
  sub.planId = plan.id;
  sub.status = 'active';
  sub.cycle = m >= 12 ? 'yearly' : 'monthly';
  sub.currentPeriodEnd = base;
  sub.history = [...(sub.history || []), { event: 'activated_manual', planId: plan.id, at: new Date(), paymentRef: `${m} mo by ${req.user.email}${note ? ` · ${note}` : ''}`, amount: m >= 12 ? planPrice(plan, 'yearly') * Math.floor(m / 12) : plan.priceMonthly * m }];
  org.isActive = true;
  await org.save();
  invalidateOrgCache(org._id);
  res.json({ success: true, data: { id: String(org._id), planId: plan.id, until: base } });
});

/** PUT /api/platform/orgs/:id/trial { days } — extend / restart the free trial. */
export const extendTrial = asyncHandler(async (req, res) => {
  const d = Number(req.body.days || 7);
  if (!Number.isInteger(d) || d < 1 || d > 90) throw new ApiError(422, 'Days must be 1–90');
  const org = await Organization.findById(req.params.id);
  if (!org) throw new ApiError(404, 'PG not found');
  const sub = org.subscription;
  const from = sub.status === 'trialing' && sub.trialEndsAt && +sub.trialEndsAt > Date.now() ? +sub.trialEndsAt : Date.now();
  sub.status = 'trialing';
  sub.trialEndsAt = new Date(from + d * 86400000);
  sub.history = [...(sub.history || []), { event: 'trial_extended', planId: sub.planId, at: new Date(), paymentRef: `+${d}d by ${req.user.email}` }];
  await org.save();
  invalidateOrgCache(org._id);
  res.json({ success: true, data: { id: String(org._id), trialEndsAt: sub.trialEndsAt } });
});

/** PUT /api/platform/orgs/:id/active { active } — suspend / restore a PG. */
export const setActive = asyncHandler(async (req, res) => {
  const org = await Organization.findById(req.params.id);
  if (!org) throw new ApiError(404, 'PG not found');
  org.isActive = !!req.body.active;
  await org.save();
  invalidateOrgCache(org._id);
  res.json({ success: true, data: { id: String(org._id), isActive: org.isActive } });
});

/** POST /api/platform/orgs/:id/reset-owner-password → new easy password to send on WhatsApp. */
export const resetOwnerPassword = asyncHandler(async (req, res) => {
  const owner = await User.findOne({ orgId: req.params.id, role: 'admin' }).sort({ createdAt: 1 }).select('+password');
  if (!owner) throw new ApiError(404, 'Owner not found');
  const pw = `Pg@${crypto.randomInt(100000, 1000000)}`;
  owner.password = pw;
  owner.failedLoginAttempts = 0;
  owner.lockedUntil = null;
  await owner.save({ validateBeforeSave: false });
  res.json({ success: true, data: { email: owner.email, phone: owner.phone || '', password: pw } });
});
