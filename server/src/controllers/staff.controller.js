import { validatePhone, phoneRegex } from '../lib/phoneValidation.js';
import crypto from 'node:crypto';
import User from '../models/User.js';
import Complaint from '../models/Complaint.js';
import { ApiError, asyncHandler } from '../middleware/error.middleware.js';
import { STAFF_PERMISSIONS, PERMISSION_KEYS, DEFAULT_STAFF_PERMISSIONS } from '../lib/permissions.js';
import { auditReq } from '../services/audit.service.js';

// Staff list/edit also covers Managers (admins who are not the owner).
const STAFF_OR_MANAGER = { $or: [{ role: 'staff' }, { role: 'admin', managerProfile: { $exists: true } }] };
const findStaffOrManager = (id) => User.findOne({ _id: id, ...STAFF_OR_MANAGER });

/** POST /api/staff (admin) */
export const createStaff = asyncHandler(async (req, res) => {
  const { name, phone, password, staffProfile, email } = req.body;
  const emailStr = String(email || '').trim().toLowerCase();
  // Phone validation — shared utility for consistent 10-digit check
  const phoneCheck = validatePhone(phone);
  if (!emailStr && !phoneCheck.valid) throw new ApiError(422, 'Enter a valid 10-digit mobile number (or an email)');
  if (emailStr) {
    const exists = await User.findOne({ email: emailStr }).setOptions({ skipTenant: true });
    if (exists) throw new ApiError(409, 'An account with this email already exists');
  } else {
    // Warden / staff without email log in with their mobile number.
    emailStr = `s${phoneCheck.digits.slice(-10)}.${crypto.randomBytes(3).toString('hex')}@noemail.kirayanama.in`;
  }
  // One mobile number = one login, so it can't be used twice.
  if (phoneCheck.valid) {
    const dup = await User.findOne({ role: { $in: ['staff', 'admin'] }, phone: phoneRegex(phone), isActive: true }).select('name');
    if (dup) throw new ApiError(409, `This mobile number is already used by ${dup.name}`);
  }
  // Easy first password (e.g. "Gopa@4821") instead of one shared default.
  const w = (String(name).replace(/[^a-z]/gi, '') || 'Staff').slice(0, 4).toLowerCase();
  const loginPassword = password || `${w[0].toUpperCase()}${w.slice(1).padEnd(3, 'x')}@${crypto.randomInt(1000, 10000)}`;

  const staff = await User.create({
    name,
    email: emailStr,
    phone,
    password: loginPassword,
    role: 'staff',
    staffProfile: { status: 'active', permissions: DEFAULT_STAFF_PERMISSIONS, ...staffProfile },
  });
  res.status(201).json({ success: true, data: { staff, login: { id: phoneCheck.digits.length === 10 ? phoneCheck.digits : emailStr, password: loginPassword } } });
});

/** GET /api/staff?staffType=&status=&search= (admin) */
export const listStaff = asyncHandler(async (req, res) => {
  const { staffType, status, search, page = 1, limit = 50 } = req.query;
  const q = { ...STAFF_OR_MANAGER };
  if (staffType) q['staffProfile.staffType'] = staffType;
  if (status) q['staffProfile.status'] = status;
  if (search) {
    q.$and = [{ $or: [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ] }];
  }

  const [staff, total] = await Promise.all([
    User.find(q).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
    User.countDocuments(q),
  ]);
  res.json({ success: true, data: { staff, total, page: Number(page), limit: Number(limit) } });
});

/** GET /api/staff/:id */
export const getStaff = asyncHandler(async (req, res) => {
  if (req.user.role === 'staff' && String(req.user._id) !== req.params.id) {
    throw new ApiError(403, 'You can only view your own profile');
  }
  const staff = await findStaffOrManager(req.params.id);
  if (!staff) throw new ApiError(404, 'Staff member not found');
  res.json({ success: true, data: { staff } });
});

/** PUT /api/staff/:id (admin) */
export const updateStaff = asyncHandler(async (req, res) => {
  const staff = await findStaffOrManager(req.params.id);
  if (!staff) throw new ApiError(404, 'Staff member not found');

  const { name, phone, isActive, staffProfile } = req.body;
  if (name !== undefined) staff.name = name;
  if (phone !== undefined) staff.phone = phone;
  if (isActive !== undefined) staff.isActive = isActive;
  if (staffProfile) {
    staff.staffProfile = {
      ...(staff.staffProfile?.toObject?.() || staff.staffProfile || {}),
      ...staffProfile,
    };
  }
  await staff.save({ validateBeforeSave: false });
  res.json({ success: true, data: { staff } });
});

/** DELETE /api/staff/:id (admin) — soft deactivate */
export const deactivateStaff = asyncHandler(async (req, res) => {
  const staff = await findStaffOrManager(req.params.id);
  if (!staff) throw new ApiError(404, 'Staff member not found');
  staff.isActive = false;
  staff.staffProfile = { ...(staff.staffProfile?.toObject?.() || {}), status: 'inactive' };
  await staff.save({ validateBeforeSave: false });

  // Don't strand open complaints on an inactive staff member — return them to
  // the unassigned/pending pool so they get reassigned.
  await Complaint.updateMany(
    { assignedStaffId: staff._id, status: { $in: ['assigned', 'in_progress'] } },
    { $set: { assignedStaffId: null, status: 'pending' } },
  );

  await auditReq(req, 'staff_removed', { targetType: 'User', targetId: staff._id, meta: { name: staff.name } });
  res.json({ success: true, message: 'Staff member deactivated' });
});

/** GET /api/staff/permissions — the granular permission catalog (admin). */
export const permissionCatalog = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: { permissions: STAFF_PERMISSIONS } });
});

/** PUT /api/staff/:id/permissions { permissions } (admin) — set a staff member's capabilities. */
export const updatePermissions = asyncHandler(async (req, res) => {
  const staff = await User.findOne({ _id: req.params.id, role: 'staff' });
  if (!staff) throw new ApiError(404, 'Staff member not found');
  const requested = Array.isArray(req.body.permissions) ? req.body.permissions : [];
  const permissions = [...new Set(requested.filter((p) => PERMISSION_KEYS.includes(p)))];
  staff.staffProfile = { ...(staff.staffProfile?.toObject?.() || staff.staffProfile || {}), permissions };
  await staff.save({ validateBeforeSave: false });
  await auditReq(req, 'permissions_changed', { targetType: 'User', targetId: staff._id, meta: { name: staff.name, permissions } });
  res.json({ success: true, data: { staff } });
});

/** GET /api/staff/:id/tasks — complaints assigned to this staff member */
export const staffTasks = asyncHandler(async (req, res) => {
  if (req.user.role === 'staff' && String(req.user._id) !== req.params.id) {
    throw new ApiError(403, 'You can only view your own tasks');
  }
  const tasks = await Complaint.find({ assignedStaffId: req.params.id })
    .populate('tenantId', 'name phone')
    .populate('roomId', 'roomNumber floor')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: { tasks } });
});


/** PUT /api/staff/:id/manager { manager: bool, canSeeMoney: bool } (owner only)
 *  Makes a staff member the PG's Manager / Warden (runs the PG like an admin),
 *  or turns a manager back into normal staff. The owner can't be changed here. */
export const setManager = asyncHandler(async (req, res) => {
  if (req.user.managerProfile) throw new ApiError(403, 'Only the PG owner can do this');
  const user = await findStaffOrManager(req.params.id);
  if (!user) throw new ApiError(404, 'Staff member not found');
  const makeManager = req.body.manager !== false;
  const canSeeMoney = !!req.body.canSeeMoney;
  if (makeManager) {
    user.role = 'admin';
    user.managerProfile = { canSeeMoney, since: user.managerProfile?.since || new Date() };
    user.staffProfile = { ...(user.staffProfile?.toObject?.() || user.staffProfile || {}), staffType: 'manager', status: 'active' };
  } else {
    user.role = 'staff';
    user.managerProfile = undefined;
  }
  await user.save({ validateBeforeSave: false });
  // Role changed → old sessions carry the old role; make them log in again.
  await User.collection.updateOne({ _id: user._id }, { $set: { refreshTokenHashes: [] } });
  await auditReq(req, makeManager ? 'manager_set' : 'manager_removed', { targetType: 'User', targetId: user._id, meta: { name: user.name, canSeeMoney } });
  res.json({ success: true, data: { staff: user } });
});
