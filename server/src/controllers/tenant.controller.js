import { validatePhone, phoneRegex } from '../lib/phoneValidation.js';
import User from '../models/User.js';
import Room from '../models/Room.js';
import Rent from '../models/Rent.js';
import Complaint from '../models/Complaint.js';
import { ApiError, asyncHandler } from '../middleware/error.middleware.js';
import { auditReq } from '../services/audit.service.js';
import crypto from 'node:crypto';
import { getSettings } from '../services/settings.service.js';
import { publicBase } from './rent.controller.js';
import { notify } from '../services/notification.service.js';
import PDFDocument from 'pdfkit';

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
  // Phone validation — shared utility for consistent 10-digit check
  const phoneCheck = validatePhone(phone);
  if (!email && !phoneCheck.valid) throw new ApiError(422, 'Enter a valid 10-digit mobile number (or an email)');
  if (email) {
    const exists = await User.findOne({ email }).setOptions({ skipTenant: true });
    if (exists) throw new ApiError(409, 'An account with this email already exists');
  }
  // One mobile number = one login, so it can't be used twice in the same PG.
  if (phoneCheck.valid) {
    const dup = await User.findOne({ role: 'tenant', phone: phoneRegex(phone), isActive: true, 'tenantProfile.status': { $ne: 'moved_out' } }).select('name');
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
  const loginId = phoneCheck.digits.length >= 10 ? phoneCheck.digits.slice(-10) : email;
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
  const previousRoomId = tenant.tenantProfile?.roomId;
  const nextRoomId = tenantProfile?.roomId !== undefined ? tenantProfile.roomId : previousRoomId;
  const moving = String(previousRoomId || '') !== String(nextRoomId || '');
  let nextRoom = null;
  if (moving && nextRoomId) {
    nextRoom = await Room.findById(nextRoomId);
    if (!nextRoom) throw new ApiError(404, 'Room not found');
    if (nextRoom.status === 'maintenance') throw new ApiError(422, 'Room is under maintenance');
    if (nextRoom.assignedTenants.length >= nextRoom.capacity) throw new ApiError(422, 'Room is full');
  }
  if (name !== undefined) tenant.name = name;
  if (phone !== undefined) tenant.phone = phone;
  if (isActive !== undefined) tenant.isActive = isActive;
  if (tenantProfile) {
    // Mutate the subdocument in place: replacing it can lose notice/date fields.
    if (!tenant.tenantProfile) tenant.tenantProfile = {};
    tenant.tenantProfile.set(tenantProfile);
  }
  await tenant.save();
  if (moving) {
    if (previousRoomId) {
      const previousRoom = await Room.findById(previousRoomId);
      if (previousRoom) {
        previousRoom.assignedTenants = previousRoom.assignedTenants.filter((id) => String(id) !== String(tenant._id));
        await previousRoom.save();
      }
    }
    if (nextRoom) {
      if (!nextRoom.assignedTenants.some((id) => String(id) === String(tenant._id))) nextRoom.assignedTenants.push(tenant._id);
      await nextRoom.save();
    }
  }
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
  if (tenant.tenantProfile) {
    tenant.tenantProfile.roomId = null;
    tenant.tenantProfile.status = 'moved_out';
    tenant.tenantProfile.moveOutDate = new Date();
  }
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

// ── Notice to leave ──────────────────────────────────────────────────────
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

async function applyNotice(tenant, { moveOutDate, reason, by }) {
  if (tenant.tenantProfile?.status !== 'active') throw new ApiError(422, 'This tenant has already moved out');
  const settings = await getSettings();
  const noticeDays = Number(settings.rent?.noticeDays ?? 30);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let date = moveOutDate ? new Date(moveOutDate) : new Date(today.getTime() + noticeDays * 86400000);
  if (Number.isNaN(date.getTime())) throw new ApiError(422, 'Choose a valid leaving date');
  if (date < today) throw new ApiError(422, 'Leaving date cannot be in the past');
  const givenAt = new Date();
  tenant.tenantProfile.moveOutDate = date;
  tenant.tenantProfile.notice = { givenAt, by, reason: String(reason || '').slice(0, 300) };
  await tenant.save({ validateBeforeSave: false });
  const shortBy = Math.max(0, noticeDays - Math.round((date - today) / 86400000));
  return { givenAt, moveOutDate: date, noticeDays, shortByDays: shortBy };
}

/** POST /api/tenants/me/notice { moveOutDate?, reason? } (tenant)
 *  Tenant tells the PG they are leaving. Always accepted and time-stamped —
 *  the app never blocks a notice, so it can't be used to hold a deposit. */
export const giveNotice = asyncHandler(async (req, res) => {
  const tenant = await User.findOne({ _id: req.user._id, role: 'tenant' });
  if (!tenant) throw new ApiError(404, 'Tenant not found');
  const info = await applyNotice(tenant, { ...req.body, by: 'tenant' });
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
  for (const a of admins) {
    await notify(a._id, {
      title: 'Notice to leave',
      message: `${tenant.name} gave notice on ${fmtDate(info.givenAt)}. Leaving on ${fmtDate(info.moveOutDate)}.${req.body.reason ? ` Reason: ${String(req.body.reason).slice(0, 80)}` : ''}`,
      type: 'general',
      link: '/admin',
    });
  }
  await notify(tenant._id, {
    title: 'Notice recorded ✅',
    message: `Your notice was recorded on ${fmtDate(info.givenAt)}. Leaving date: ${fmtDate(info.moveOutDate)}. Keep this as proof.`,
    type: 'general',
    link: '/tenant',
  });
  await auditReq(req, 'notice_given', { targetType: 'User', targetId: tenant._id, meta: { by: 'tenant', moveOutDate: info.moveOutDate } });
  res.json({ success: true, data: { notice: tenant.tenantProfile.notice, ...info } });
});

/** POST /api/tenants/:id/notice { moveOutDate?, reason? } (admin) — owner records a notice. */
export const ownerNotice = asyncHandler(async (req, res) => {
  const tenant = await User.findOne({ _id: req.params.id, role: 'tenant' });
  if (!tenant) throw new ApiError(404, 'Tenant not found');
  const info = await applyNotice(tenant, { ...req.body, by: 'owner' });
  await notify(tenant._id, {
    title: 'Notice to leave',
    message: `The PG recorded a notice for you on ${fmtDate(info.givenAt)}. Leaving date: ${fmtDate(info.moveOutDate)}.`,
    type: 'general',
    link: '/tenant',
  });
  await auditReq(req, 'notice_given', { targetType: 'User', targetId: tenant._id, meta: { by: 'owner', moveOutDate: info.moveOutDate } });
  res.json({ success: true, data: { notice: tenant.tenantProfile.notice, ...info } });
});

/** DELETE /api/tenants/:id/notice (admin) — tenant is staying after all. */
export const cancelNotice = asyncHandler(async (req, res) => {
  const tenant = await User.findOne({ _id: req.params.id, role: 'tenant' });
  if (!tenant) throw new ApiError(404, 'Tenant not found');
  tenant.tenantProfile.moveOutDate = null;
  tenant.tenantProfile.notice = { givenAt: null, by: null, reason: '' };
  await tenant.save({ validateBeforeSave: false });
  await notify(tenant._id, { title: 'Notice cancelled', message: 'Your notice to leave was cancelled. You are staying on.', type: 'general', link: '/tenant' });
  await auditReq(req, 'notice_cancelled', { targetType: 'User', targetId: tenant._id, meta: {} });
  res.json({ success: true, data: { tenant } });
});

// ── Police verification form (PDF) ───────────────────────────────────────
/** GET /api/tenants/:id/police-form (admin) — pre-filled tenant verification
 *  form to print, sign and submit at the police station / upload on the
 *  Uttarakhand Police citizen portal. */
export const policeForm = asyncHandler(async (req, res) => {
  const tenant = await User.findOne({ _id: req.params.id, role: 'tenant' }).populate('tenantProfile.roomId', 'roomNumber');
  if (!tenant) throw new ApiError(404, 'Tenant not found');
  const settings = await getSettings();
  const owner = await User.findOne({ role: 'admin', managerProfile: { $exists: false } }).select('name phone');
  const tp = tenant.tenantProfile || {};
  const realEmail = tenant.email && !tenant.email.endsWith(`@${NO_EMAIL_DOMAIN}`) ? tenant.email : '';
  const idLabel = { aadhaar: 'Aadhaar', passport: 'Passport', driving_license: 'Driving licence', voter_id: 'Voter ID', other: 'Other' }[tp.idProof?.type] || '';

  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const safe = String(tenant.name || 'tenant').replace(/[^a-z0-9]+/gi, '_');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Police_Verification_${safe}.pdf"`);
  doc.pipe(res);

  const W = doc.page.width - 80;
  doc.font('Helvetica-Bold').fontSize(15).fillColor('#1D4E89').text('TENANT / PG RESIDENT VERIFICATION FORM', { align: 'center' });
  doc.moveDown(0.2).font('Helvetica').fontSize(9).fillColor('#555')
    .text('For the local police station / Uttarakhand Police citizen portal (policecitizenportal.uk.gov.in)', { align: 'center' });
  doc.moveDown(0.8);

  // Photo box
  const top = doc.y;
  doc.rect(40 + W - 95, top, 95, 115).strokeColor('#999').stroke();
  doc.fontSize(8).fillColor('#999').text('Paste recent\npassport-size\nphoto', 40 + W - 95, top + 45, { width: 95, align: 'center' });
  doc.fillColor('#000');

  const section = (title, y) => {
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#1D4E89').text(title, 40, y ?? doc.y);
    doc.moveTo(40, doc.y + 2).lineTo(40 + W, doc.y + 2).strokeColor('#1D4E89').lineWidth(0.7).stroke();
    doc.moveDown(0.5).fillColor('#000');
  };
  const row = (label, value, width = W) => {
    const y = doc.y;
    doc.font('Helvetica').fontSize(9.5).fillColor('#555').text(label, 40, y, { width: 150 });
    doc.font('Helvetica-Bold').fillColor('#000').text(value || ' ', 195, y, { width: width - 155 });
    const lineY = Math.max(doc.y, y + 13) + 1;
    doc.moveTo(195, lineY).lineTo(40 + width, lineY).strokeColor('#ccc').lineWidth(0.5).stroke();
    doc.y = lineY + 5;
  };

  section('1. Landlord / PG details', top);
  const narrow = W - 105;
  row('PG / Hostel name', settings.business?.name, narrow);
  row('Address', settings.business?.address, narrow);
  row('Owner name', owner?.name, narrow);
  row('Owner mobile', owner?.phone || settings.business?.phone, narrow);
  doc.y = Math.max(doc.y, top + 125);
  doc.moveDown(0.5);

  section('2. Tenant details');
  row('Full name', tenant.name);
  row("Father's name", tp.fatherName);
  row('Date of birth', tp.dateOfBirth ? fmtDate(tp.dateOfBirth) : '');
  row('Mobile', tenant.phone);
  row('Email', realEmail);
  row('Permanent address', tp.permanentAddress || tp.guardianDetails?.address);
  row('ID proof', idLabel ? `${idLabel}${tp.idProof?.number ? ` - ${tp.idProof.number}` : ''}` : '');
  row('College / course / work', tp.college);
  doc.moveDown(0.5);

  section('3. Stay details');
  row('Room / bed', tp.roomId?.roomNumber ? `Room ${tp.roomId.roomNumber}` : '');
  row('Staying since', tp.joiningDate ? fmtDate(tp.joiningDate) : '');
  row('Monthly rent (Rs.)', tp.rentAmount ? String(tp.rentAmount) : '');
  doc.moveDown(0.5);

  section('4. Family / emergency contact');
  const g = tp.guardianDetails || {};
  const e = tp.emergencyContact || {};
  row('Guardian name & mobile', [g.name, g.phone].filter(Boolean).join(' - '));
  row('Emergency contact', [e.name, e.relation && `(${e.relation})`, e.phone].filter(Boolean).join(' '));
  doc.moveDown(0.8);

  doc.font('Helvetica').fontSize(9).fillColor('#333').text(
    'Declaration: I confirm that the details above are true. I have attached a self-attested copy of my ID proof and a recent photograph.',
    40, doc.y, { width: W });
  doc.moveDown(2.2);
  const sy = doc.y;
  doc.moveTo(40, sy).lineTo(220, sy).strokeColor('#000').stroke();
  doc.moveTo(40 + W - 180, sy).lineTo(40 + W, sy).stroke();
  doc.fontSize(9).text('Tenant signature & date', 40, sy + 4);
  doc.text('Owner signature & date', 40 + W - 180, sy + 4);
  doc.moveDown(2);
  doc.fontSize(8).fillColor('#777').text(
    'Attach: ID proof copy (Aadhaar / Voter ID / DL / Passport), photo. Residents from outside Uttarakhand may also need a character certificate from their home police station. '
    + 'Submit at your local police station, or fill the same details online on the citizen portal under "Tenant/PG Verification Request". Generated by Kirayanama.',
    40, doc.y, { width: W });
  doc.end();
});
