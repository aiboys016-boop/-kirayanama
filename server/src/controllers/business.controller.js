import mongoose from 'mongoose';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import Room from '../models/Room.js';
import { ApiError, asyncHandler } from '../middleware/error.middleware.js';
import { getPlan, TRIAL_PLAN, TRIAL_DAYS } from '../lib/plans.js';
import { subscriptionState, invalidateOrgCache } from '../middleware/subscription.middleware.js';
import { runWithTenant } from '../lib/tenantContext.js';

const isOrgManaged = (user, orgId) =>
  user.managedOrgIds?.some((id) => String(id) === String(orgId)) || String(user.orgId) === String(orgId);

const ensureManaged = (user, orgId) => {
  if (!isOrgManaged(user, orgId)) throw new ApiError(403, 'You do not manage this business');
};

/**
 * GET /api/businesses — list every business (PG/hostel) the owner manages,
 * each with live counts + subscription state. Lightweight: one aggregation
 * per model, all scoped to the caller's managed orgs.
 */
export const listBusinesses = asyncHandler(async (req, res) => {
  const managed = [...(req.user.managedOrgIds || []), req.user.orgId].filter(Boolean);
  const ids = managed.map((id) => new mongoose.Types.ObjectId(id));

  const [orgs, rooms, tenants] = await Promise.all([
    Organization.find({ _id: { $in: ids } }).sort({ createdAt: 1 }).lean(),
    Room.aggregate([{ $match: { orgId: { $in: ids } } }, { $group: { _id: '$orgId', count: { $sum: 1 }, beds: { $sum: '$capacity' } } }]).option({ skipTenant: true }),
    User.aggregate([{ $match: { orgId: { $in: ids }, role: 'tenant', 'tenantProfile.status': 'active' } }, { $group: { _id: '$orgId', n: { $sum: 1 } } }]).option({ skipTenant: true }),
  ]);
  const rBy = Object.fromEntries(rooms.map((x) => [String(x._id), x]));
  const tBy = Object.fromEntries(tenants.map((x) => [String(x._id), x]));

  const businesses = orgs.map((o) => {
    const sub = o.subscription || {};
    const state = o.isActive === false ? 'suspended' : subscriptionState(o);
    const id = String(o._id);
    return {
      id,
      name: o.name,
      slug: o.slug,
      propertyType: o.propertyType,
      isPrimary: String(o._id) === String(req.user.orgId),
      plan: getPlan(sub.planId)?.name || sub.planId,
      status: sub.status,
      state,
      rooms: rBy[id]?.count || 0,
      beds: rBy[id]?.beds || 0,
      tenants: tBy[id]?.n || 0,
      createdAt: o.createdAt,
    };
  });

  res.json({ success: true, data: { businesses, activeId: req.activeOrgId } });
});

/**
 * POST /api/businesses — create a NEW PG/hostel business and add it to the
 * owner's managed list. Runs in the current tenant context so the new org
 * doc is created, then we attach it to the caller.
 */
export const createBusiness = asyncHandler(async (req, res) => {
  const { name, propertyType } = req.body;
  if (!name?.trim()) throw new ApiError(400, 'Business name is required');

  // Create the organization OUTSIDE the current tenant so it isn't scoped to
  // the primary org. We build it via a fresh context.
  const org = await runWithTenant(null, async () => {
    const o = await Organization.create({
      name: name.trim(),
      slug: await Organization.generateSlug(name),
      propertyType: propertyType === 'hostel' ? 'hostel' : 'pg',
      subscription: {
        planId: TRIAL_PLAN,
        status: 'trialing',
        trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86400000),
        history: [{ event: 'trial_started', planId: TRIAL_PLAN }],
      },
    });
    return o;
  });

  const user = await User.findById(req.user._id);
  const managed = new Set([...(user.managedOrgIds || []), user.orgId].map(String));
  managed.add(String(org._id));
  user.managedOrgIds = Array.from(managed).map((id) => new mongoose.Types.ObjectId(id));
  await user.save({ validateBeforeSave: false });
  invalidateOrgCache(org._id);

  res.status(201).json({
    success: true,
    data: {
      id: String(org._id),
      name: org.name,
      slug: org.slug,
      propertyType: org.propertyType,
      isPrimary: false,
      plan: 'trial',
      status: 'trialing',
      state: 'trialing',
      rooms: 0,
      beds: 0,
      tenants: 0,
      createdAt: org.createdAt,
    },
  });
});

/**
 * POST /api/businesses/:id/switch — set the active business for subsequent
 * requests. The client also sends X-Org-Id per request; this endpoint just
 * validates ownership and echoes the active id back.
 */
export const switchBusiness = asyncHandler(async (req, res) => {
  ensureManaged(req.user, req.params.id);
  res.json({ success: true, data: { activeId: req.params.id } });
});

/**
 * PUT /api/businesses/:id — rename / update a managed business.
 */
export const updateBusiness = asyncHandler(async (req, res) => {
  ensureManaged(req.user, req.params.id);
  const org = await Organization.findById(req.params.id);
  if (!org) throw new ApiError(404, 'Business not found');
  if (req.body.name !== undefined) {
    org.name = req.body.name.trim();
    if (!org.name) throw new ApiError(400, 'Business name cannot be empty');
  }
  if (req.body.propertyType !== undefined) org.propertyType = req.body.propertyType === 'hostel' ? 'hostel' : 'pg';
  await org.save();
  res.json({ success: true, data: { id: String(org._id), name: org.name, propertyType: org.propertyType } });
});

/**
 * DELETE /api/businesses/:id — remove a business from the owner's managed
 * list. If it's the primary org, we refuse (an owner always needs a home).
 * The org itself and its data are left intact for the platform team.
 */
export const removeBusiness = asyncHandler(async (req, res) => {
  ensureManaged(req.user, req.params.id);
  if (String(req.params.id) === String(req.user.orgId)) {
    throw new ApiError(400, 'This is your primary business — you cannot remove it. Delete the account instead.');
  }
  const user = await User.findById(req.user._id);
  user.managedOrgIds = (user.managedOrgIds || []).filter((id) => String(id) !== String(req.params.id));
  await user.save({ validateBeforeSave: false });
  res.json({ success: true, message: 'Business removed from your list' });
});
