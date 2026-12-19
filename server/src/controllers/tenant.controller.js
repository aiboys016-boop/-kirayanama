import User from '../models/User.js';
import Room from '../models/Room.js';
import Rent from '../models/Rent.js';
import Complaint from '../models/Complaint.js';
import { ApiError, asyncHandler } from '../middleware/error.middleware.js';
import { auditReq } from '../services/audit.service.js';
import crypto from 'node:crypto';
import { getSettings } from '../services/settings.service.js';
import { publicBase } from './rent.controller.js';

/** Tenants without email get an internal placeholder (login is by mobile number). */
export const NO_EMAIL_DOMAIN = 'noemail.kirayanama.in';
const placeholderEmail = (phone) =>
  `t${String(phone || '').replace(/\D/g, '').slice(-10) || 'x'}.${crypto.randomBytes(3).toString('hex')}@${NO_EMAIL_DOMAIN}`;
/** Easy-to-type first password, e.g. "Rohi@4827". */
const easyPassword = (name) => {
  const w = (String(name || 'Pg').replace(/[^a-z]/gi, '') || 'Pg').slice(0, 4).toLowerCase();
  return `${w[0].toUpperCase()}${w.slice(1).padEnd(3, 'x')}@${crypto.randomInt(1000, 10000)}`;
};
const waNumber = (p) => { const d = String(p || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? `91${d}` : ''; };

/** POST /api/tenants (admin) — create tenant account */
export const createTenant = asyncHandler(async (req, res) => {
  const { name, phone, password, tenantProfile } = req.body;
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!String(name || '').trim()) throw new ApiError(422, 'Name is required');
  const digits = String(phone || '').replace(/\D/g, '');
  if (!email && digits.length < 10) throw new ApiError(422, 'Enter a 10-digit mobile number (or an email)');
  if (email) {
    const exists = await User.findOne({ email }).setOptions({ skipTenant: true });
    if (exists) throw new ApiError(409, 'An account with this email already exists');
  }
  // One mobile number = one login, so it can't be used twice in the same PG.
  if (digits.length >= 10) {
    const d = digits.slice(-10);
    const re = new RegExp(`${d.split('').join(String.raw`\D*`)}$`);
    const dup = await User.findOne({ role: 'tenant', phone: re, isActive: true, 'tenantProfile.status': { $ne: 'moved_out' } }).select('name');
    if (dup) throw new ApiError(409, `This mobile number is already added for ${dup.name}`);
  }
  const loginPassword = password || easyPassword(name);

  const tenant = await User.create({
    name,
    email: email || placeholderEmail(phone),
    phone,
    password: loginPassword,
    role: 'tenant',
    tenantProfile: {
      status: 'active',
      joiningDate: new Date(),
      ...tenantProfile,
    },
  });

  // Optional immediate room assignment
  if (tenantProfile?.roomId) {
    const room = await Room.findById(tenantProfile.roomId);
    if (room && room.assignedTenants.length < room.capacity && room.status !== 'maintenance') {
      room.assignedTenants.push(tenant._id);
      await room.save();
      if (!tenant.tenantProfile.rentAmount) {
        tenant.tenantProfile.rentAmount = room.rentAmount;
        await tenant.save({ validateBeforeSave: false });
      }
    } else {
      tenant.tenantProfile.roomId = null;
      await tenant.save({ validateBeforeSave: false });
    }
  }

  // Welcome message with login details, ready to send on WhatsApp.
  const settings = await getSettings();
  const pgName = settings.business?.name || 'PG';
  const loginId = digits.length >= 10 ? digits.slice(-10) : email;
  const text = `Namaste ${tenant.name} 🙏\n${pgName} mein aapka swagat hai.\n\n`
    + `Kiraya, receipt, shikayat aur khaane ka menu — sab is app mein:\n${publicBase(req)}/login\n\n`
    + `Login: ${loginId}\nPassword: ${loginPassword}\n\n(Login ke baad Profile mein password badal sakte hain.)`;
  const wa = waNumber(phone);
  res.status(201).json({
    success: true,
    data: {
      tenant,
      login: { id: loginId, password: password ? null : loginPassword },
      welcome: { text, whatsapp: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}` },
    },
  });
});

/** GET /api/tenants?status=&search=&roomId=&page=&limit= (admin/staff) */
export const listTenants = asyncHandler(async (req, res) => {
  const { status, search, roomId, page = 1, limit = 50 } = req.query;
  const q = { role: 'tenant' };
  if (status) q['tenantProfile.status'] = status;
  if (roomId) q['tenantProfile.roomId'] = roomId;
  if (search) {
    q.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  const [tenants, total] = await Promise.all([
    User.find(q)
      .populate('tenantProfile.roomId', 'roomNumber floor roomType')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit)),
    User.countDocuments(q),
  ]);

  res.json({ success: true, data: { tenants, total, page: Number(page), limit: Number(limit) } });
});

/** GET /api/tenants/:id — admin/staff, or the tenant themself */
export const getTenant = asyncHandler(async (req, res) => {
  if (req.user.role === 'tenant' && String(req.user._id) !== req.params.id) {
    throw new ApiError(403, 'You can only view your own profile');
  }
  const tenant = await User.findOne({ _id: req.params.id, role: 'tenant' }).populate(
    'tenantProfile.roomId',
    'roomNumber floor roomType rentAmount facilities',
  );
  if (!tenant) throw new ApiError(404, 'Tenant not found');
  res.json({ success: true, data: { tenant } });
});

/** PUT /api/tenants/:id (admin) */
export const updateTenant = asyncHandler(async (req, res) => {
  const tenant = await User.findOne({ _id: req.params.id, role: 'tenant' });
  if (!tenant) throw new ApiError(404, 'Tenant not found');

  const { name, phone, isActive, tenantProfile } = req.body;
  if (name !== undefined) tenant.name = name;
  if (phone !== undefined) tenant.phone = phone;
  if (isActive !== undefined) tenant.isActive = isActive;
  if (tenantProfile) {
    tenant.tenantProfile = {
      ...(tenant.tenantProfile?.toObject?.() || tenant.tenantProfile || {}),
      ...tenantProfile,
    };
  }
  await tenant.save({ validateBeforeSave: false });
  res.json({ success: true, data: { tenant } });
});

/** DELETE /api/tenants/:id (admin) — soft deactivate + detach from room */
export const deactivateTenant = asyncHandler(async (req, res) => {
  const tenant = await User.findOne({ _id: req.params.id, role: 'tenant' });
  if (!tenant) throw new ApiError(404, 'Tenant not found');

  if (tenant.tenantProfile?.roomId) {
    const room = await Room.findById(tenant.tenantProfile.roomId);
    if (room) {
      room.assignedTenants = room.assignedTenants.filter((t) => String(t) !== String(tenant._id));
      await room.save();
    }
  }

  tenant.isActive = false;
  tenant.tenantProfile = {
    ...(tenant.tenantProfile?.toObject?.() || {}),
    roomId: null,
    status: 'moved_out',
    moveOutDate: new Date(),
  };
  await tenant.save({ validateBeforeSave: false });

  await auditReq(req, 'resident_removed', { targetType: 'User', targetId: tenant._id, meta: { name: tenant.name } });
  res.json({ success: true, message: 'Tenant deactivated and moved out' });
});

/** GET /api/tenants/:id/rent — rent history for a tenant */
export const tenantRents = asyncHandler(async (req, res) => {
  if (req.user.role === 'tenant' && String(req.user._id) !== req.params.id) {
    throw new ApiError(403, 'You can only view your own rent');
  }
  const rents = await Rent.find({ tenantId: req.params.id })
    .populate('roomId', 'roomNumber')
    .sort({ year: -1, month: -1 });
  res.json({ success: true, data: { rents } });
});

/** GET /api/tenants/:id/complaints */
export const tenantComplaints = asyncHandler(async (req, res) => {
  if (req.user.role === 'tenant' && String(req.user._id) !== req.params.id) {
    throw new ApiError(403, 'You can only view your own complaints');
  }
  const complaints = await Complaint.find({ tenantId: req.params.id })
    .populate('assignedStaffId', 'name')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: { complaints } });
});
