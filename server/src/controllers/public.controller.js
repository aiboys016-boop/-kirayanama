import Rent, { periodLabel, rentBalance } from '../models/Rent.js';
import { assertUtrUnused } from './rent.controller.js';
import { ApiError, asyncHandler } from '../middleware/error.middleware.js';
import User from '../models/User.js';
import { runWithTenant } from '../lib/tenantContext.js';
import Organization from '../models/Organization.js';
import Room from '../models/Room.js';
import { getSettings } from '../services/settings.service.js';
import { notify } from '../services/notification.service.js';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

/** Mask a name for a public page: keep the first name, initial the rest.
 *  "Aditya Kulkarni" → "Aditya K." */
const maskName = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '—';
  return parts.map((p, i) => (i === 0 ? p : `${p[0].toUpperCase()}.`)).join(' ');
};

const receiptNo = (id) => `HH-${String(id).slice(-8).toUpperCase()}`;

/** GET /api/public/verify/:id — unauthenticated receipt authenticity check.
 *  The QR printed on every receipt resolves here. Returns only the minimal,
 *  non-sensitive fields needed to confirm a receipt is genuine. */
export const verifyReceipt = asyncHandler(async (req, res) => {
  let rent = null;
  try {
    rent = await Rent.findById(req.params.id)
      .populate('tenantId', 'name')
      .populate('roomId', 'roomNumber');
  } catch {
    rent = null; // malformed id → treated as not found
  }

  if (!rent || rent.status !== 'paid') {
    return res.json({ success: true, data: { valid: false } });
  }

  res.json({
    success: true,
    data: {
      valid: true,
      receiptNo: receiptNo(rent._id),
      business: (await runWithTenant(rent.orgId, () => getSettings()))?.business?.name || process.env.BUSINESS_NAME || 'Kirayanama',
      amount: rent.status === 'paid' ? rent.totalAmount : rentBalance(rent),
      period: `${MONTHS[rent.month - 1]} ${rent.year}`,
      paidAt: rent.paidAt,
      tenant: maskName(rent.tenantId?.name),
      room: rent.roomId?.roomNumber || null,
      method: rent.paymentMethod || null,
    },
  });
});

/* ── Kirayanama: private pay link (no login) ─────────────────────────────
 * The token is random (96 bits) and only shared with the tenant on WhatsApp.
 * The page shows only that tenant's own bill; money goes straight to the
 * owner's UPI ID — the app never holds money. */
async function rentByToken(token) {
  if (!token || typeof token !== 'string' || token.length < 10 || token.length > 40) return null;
  return Rent.findOne({ payToken: token }).setOptions({ skipTenant: true })
    .populate('tenantId', 'name').populate('roomId', 'roomNumber');
}

function payView(rent, settings) {
  const vpa = settings?.payments?.upiVpa || process.env.UPI_VPA || '';
  const payee = settings?.payments?.upiPayeeName || settings?.business?.name || 'PG';
  const period = periodLabel(rent);
  const amount = rentBalance(rent);
  const enc = encodeURIComponent;
  const intent = vpa
    ? `upi://pay?pa=${enc(vpa)}&pn=${enc(payee)}&am=${amount.toFixed(2)}&cu=INR&tn=${enc(`Rent ${period} ${rent.roomId?.roomNumber ? `Room ${rent.roomId.roomNumber}` : ''}`.trim())}`
    : '';
  return {
    pg: { name: settings?.business?.name || 'PG', phone: settings?.business?.phone || '', address: settings?.business?.address || '' },
    tenant: rent.tenantId?.name || '',
    room: rent.roomId?.roomNumber || null,
    period,
    status: rent.status,
    dueDate: rent.dueDate,
    breakup: {
      rent: rent.rentAmount, electricity: rent.electricityCharge || 0,
      electricityMeta: rent.electricityMeta || null, lateFee: rent.lateFee || 0, discount: rent.discount || 0,
    },
    amount,
    total: Number(rent.totalAmount || 0),
    paidSoFar: Number(rent.amountPaid || 0),
    note: rent.note || '',
    upi: { configured: !!vpa, vpa, payee, intent },
    claim: { status: rent.claim?.status || 'none', utr: rent.claim?.utr || null, note: rent.claim?.note || null },
    paidAt: rent.paidAt,
    receiptId: rent.status === 'paid' ? String(rent._id) : null,
  };
}

/** GET /api/public/pay/:token */
export const getPayPage = asyncHandler(async (req, res) => {
  const rent = await rentByToken(req.params.token);
  if (!rent) throw new ApiError(404, 'This payment link is invalid or expired');
  const settings = await runWithTenant(rent.orgId, () => getSettings());
  const org = await Organization.findById(rent.orgId).select('slug').lean();
  // demoPg lets the demo PG wear the prospect's name; real PGs never do.
  res.json({ success: true, data: { ...payView(rent, settings), demoPg: process.env.DEMO_MODE === '1' && org?.slug === 'shivalik-girls-pg' } });
});

/** POST /api/public/pay/:token/claim { utr } — tenant says "I paid". */
export const claimPayment = asyncHandler(async (req, res) => {
  const rent = await rentByToken(req.params.token);
  if (!rent) throw new ApiError(404, 'This payment link is invalid or expired');
  if (rent.status === 'paid') throw new ApiError(409, 'This rent is already paid');
  const utr = String(req.body?.utr || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9]{6,30}$/.test(utr)) throw new ApiError(422, 'Enter the 12-digit UTR / UPI reference number from your payment app');

  const due = rentBalance(rent);
  let amount = req.body?.amount === undefined || req.body?.amount === '' ? due : Math.round(Number(req.body.amount));
  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(422, 'Enter the amount you paid');
  if (amount > due) amount = due;
  await runWithTenant(rent.orgId, () => assertUtrUnused(utr, rent._id));

  rent.claim = { status: 'claimed', utr, amount, at: new Date(), note: null };
  await rent.save();

  await runWithTenant(rent.orgId, async () => {
    const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
    for (const a of admins) {
      await notify(a._id, {
        title: 'Payment to confirm',
        message: `${rent.tenantId?.name || 'Tenant'} says ₹${amount}${amount < due ? ` (part of ₹${due})` : ''} paid by UPI (UTR ${utr}). Check your UPI app and confirm.`,
        type: 'payment',
        link: '/admin',
      });
    }
  });
  const settings = await runWithTenant(rent.orgId, () => getSettings());
  const org = await Organization.findById(rent.orgId).select('slug').lean();
  // demoPg lets the demo PG wear the prospect's name; real PGs never do.
  res.json({ success: true, data: { ...payView(rent, settings), demoPg: process.env.DEMO_MODE === '1' && org?.slug === 'shivalik-girls-pg' } });
});

/** GET /api/public/config — tiny runtime flags for the SPA. */
export const config = (_req, res) => res.json({
  success: true,
  data: {
    demo: process.env.DEMO_MODE === '1',
    brand: 'Kirayanama',
    // Where real owners should go / whom to contact (shown on the demo server's signup page).
    appUrl: process.env.APP_URL || '',
    ephemeral: process.env.USE_MEMORY_DB === 'true', // data resets on restart
    contactWhatsapp: String(process.env.PLATFORM_WHATSAPP || '').replace(/\D/g, ''),
  },
});

/** GET /api/public/org/:slug — PG name + free beds for the Join-QR enquiry page. */
export const orgInfo = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase().trim().slice(0, 80);
  const org = await Organization.findOne({ slug, isActive: true }).lean();
  if (!org) throw new ApiError(404, 'This link is invalid or no longer active');
  const data = await runWithTenant(org._id, async () => {
    const settings = await getSettings();
    const rooms = await Room.find({ status: { $ne: 'maintenance' } }).select('capacity assignedTenants rentAmount').lean();
    const free = rooms.reduce((n, r) => n + Math.max(0, r.capacity - (r.assignedTenants?.length || 0)), 0);
    const rents = rooms.map((r) => r.rentAmount).filter(Boolean);
    return {
      name: settings.business?.name || org.name,
      address: settings.business?.address || '',
      phone: settings.business?.phone || org.phone || '',
      freeBeds: free,
      rentFrom: rents.length ? Math.min(...rents) : null,
    };
  });
  res.json({ success: true, data });
});
