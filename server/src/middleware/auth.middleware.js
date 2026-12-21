import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { ApiError, asyncHandler } from './error.middleware.js';
import { runWithTenant } from '../lib/tenantContext.js';
import { assertWritable } from './subscription.middleware.js';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
// Auth + billing must stay reachable when a subscription lapses (renewal path).
const SUBSCRIPTION_EXEMPT = /^\/api\/(auth|billing|platform)(\/|$)/;

/** Verify Bearer access token, attach req.user, establish the org context
 *  every downstream query is scoped by, and freeze writes for lapsed orgs. */
export const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  // Some proxies (preview windows, corporate gateways) strip or replace the
  // Authorization header — so the client also sends X-Access-Token.
  const token = (header.startsWith('Bearer ') ? header.slice(7) : null) || req.headers['x-access-token'] || null;
  if (!token) throw new ApiError(401, 'Not authenticated');

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch {
    throw new ApiError(401, 'Session expired — please log in again');
  }

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) throw new ApiError(401, 'Account not found or deactivated');

  req.user = user;
  if (!user.orgId) return next(); // legacy/ops accounts — unscoped

  // Multi-business: pick the active business from the X-Org-Id header.
  // The owner manages several PGs from one login. The client sends
  // X-Org-Id: <orgId> to act within a specific business; if absent (or the
  // org isn't managed by this user) it falls back to the primary orgId.
  let activeOrgId = user.orgId;
  const requested = req.headers['x-org-id'];
  if (requested && user.managedOrgIds?.some((id) => String(id) === String(requested))) {
    activeOrgId = requested;
  }
  req.activeOrgId = activeOrgId;

  if (MUTATING.has(req.method) && !SUBSCRIPTION_EXEMPT.test(req.originalUrl)) {
    await assertWritable(activeOrgId);
  }
  return runWithTenant(activeOrgId, next);
});

/** Role gate: authorize('admin'), authorize('admin', 'staff'), … */
export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(new ApiError(401, 'Not authenticated'));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission for this action'));
    }
    if (req.user.role === 'admin' && req.user.managerProfile) {
      const blocked = managerBlock(req);
      if (blocked) return next(new ApiError(403, blocked));
    }
    next();
  };

// ── Manager / Warden limits ────────────────────────────────────────────
// A manager is an admin who is not the owner. Some things stay with the owner
// always; money pages are open only if the owner switched "can see money" on.
const OWNER_ONLY = [
  { re: /^\/api\/billing(\/|$)/, write: true },          // plan & payment to Kirayanama
  { re: /^\/api\/settings(\/|$)/, write: true },         // UPI ID, PG details
  { re: /^\/api\/platform(\/|$)/ },
  { re: /^\/api\/audit-logs(\/|$)/ },
  { re: /^\/api\/staff\/[^/]+\/manager$/ },               // who is a manager
];
const MONEY = [
  /^\/api\/(reports|expenses|settlements|payroll)(\/|$)/,
  /^\/api\/dashboard\/admin(\/|$)/,
];
export function managerBlock(req) {
  const path = (req.originalUrl || '').split('?')[0];
  const write = req.method !== 'GET';
  if (OWNER_ONLY.some((r) => r.re.test(path) && (!r.write || write))) return 'Only the PG owner can do this';
  if (!req.user.managerProfile.canSeeMoney && MONEY.some((re) => re.test(path))) {
    return 'The owner has not given you access to money and accounts';
  }
  return null;
}

/** Fine-grained gate for staff actions. Admins always pass; staff pass only if
 *  the capability is in their staffProfile.permissions. Use AFTER authorize(). */
export const requirePermission =
  (key) =>
  (req, _res, next) => {
    if (req.user?.role === 'admin') return next();
    if (req.user?.role === 'staff' && (req.user.staffProfile?.permissions || []).includes(key)) return next();
    return next(new ApiError(403, `You don't have permission for this — ask an admin to grant "${key}".`));
  };
