import crypto from 'crypto';
import { joiningRentTerms, joiningDay, nextJoiningRent } from '../lib/joiningRent.js';
import Rent, { periodLabel, rentBalance } from '../models/Rent.js';
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import Room from '../models/Room.js';
import { ApiError, asyncHandler } from '../middleware/error.middleware.js';
import { createOrder, verifySignature, paymentMode, gatewayLive } from '../services/payment.service.js';
import { generateReceipt, receiptFileExists } from '../services/receipt.service.js';
import { sendEmail, emailTemplates } from '../services/email.service.js';
import { sendWhatsApp, sendSms, messageTemplates, waLink } from '../services/messaging.service.js';
import { notify } from '../services/notification.service.js';
import { getSettings } from '../services/settings.service.js';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

/** Public base URL for links sent to tenants (pay page, receipts). */
export const publicBase = (req) =>
  (process.env.PUBLIC_URL || `${req.protocol}://${req.get('x-forwarded-host') || req.get('host')}`).replace(/\/$/, '');
const payUrlFor = (req, rent) => (rent.payToken ? `${publicBase(req)}/pay/${rent.payToken}` : '');

/** POST /api/rents/generate { month, year, dueDay } (admin)
 *  Creates a rent record for every ACTIVE tenant with a room. Skips existing. */
export const generateRents = asyncHandler(async (req, res) => {
  const now = new Date();
  const settings = await getSettings();
  const joiningBased = settings.rent?.billingBasis === 'joining_date';
  const indiaToday = joiningDay(now);
  const month = Number(req.body.month) || (joiningBased ? indiaToday.month : now.getMonth() + 1);
  const year = Number(req.body.year) || (joiningBased ? indiaToday.year : now.getFullYear());
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2020 || year > 2200) throw new ApiError(422, 'Choose a valid month and year');
  const dueDay = Number(req.body.dueDay) || settings.rent?.dueDay || 5;

  const tenants = await User.find({
    role: 'tenant',
    isActive: true,
    'tenantProfile.status': 'active',
    'tenantProfile.roomId': { $ne: null },
  });

  // Bills made after the due day (e.g. first month on the app) get a fair
  // 5-day window instead of being "overdue" the moment they're created.
  let due = new Date(year, month - 1, dueDay);
  const grace = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 5);
  if (due < now) due = grace;
  const dueLabel = `${due.getDate()}/${due.getMonth() + 1}/${due.getFullYear()}`;

  if (joiningBased && tenants.some((t) => !joiningDay(t.tenantProfile?.joiningDate))) {
    throw new ApiError(422, 'Set each resident joining date before making joining-date bills');
  }
  const defaultCycle = Number(settings.rent?.cycleMonths) || 1;
  const prorate = settings.rent?.prorateFirstMonth !== false;
  const target = year * 12 + (month - 1);
  const daysInMonth = new Date(year, month, 0).getDate();

  let created = 0;
  let skipped = 0;
  for (const t of tenants) {
    const datedTerms = joiningBased ? joiningRentTerms(t.tenantProfile, settings.rent, month, year) : null;
    // Do not create an advance bill before the joining-date renewal.
    if (joiningBased && (!datedTerms || datedTerms.periodStart > now)) { skipped++; continue; }
    // Already billed for this month — either a bill for this month, or a
    // 3/6/12-month bill that started earlier and still covers it.
    const recent = await Rent.find({ tenantId: t._id, year: { $gte: year - 1, $lte: year } }).select('month year periodMonths');
    const covered = recent.some((r) => {
      const start = r.year * 12 + (r.month - 1);
      return target >= start && target < start + (r.periodMonths || 1);
    });
    if (covered) {
      skipped++;
      continue;
    }
    // Not billed for months before they joined.
    const jd = t.tenantProfile.joiningDate ? new Date(t.tenantProfile.joiningDate) : null;
    if (jd && (joiningBased ? joiningDay(jd).year * 12 + joiningDay(jd).month - 1 : jd.getFullYear() * 12 + jd.getMonth()) > target) {
      skipped++;
      continue;
    }
    const monthly = Number(t.tenantProfile.rentAmount) || 0;
    const cycle = Number(t.tenantProfile.cycleMonths) || defaultCycle;
    let amount = monthly * cycle;
    let note = cycle > 1 ? `${cycle} months × ₹${monthly.toLocaleString('en-IN')}` : '';
    // First month, joined after the 1st → charge only the days stayed.
    const firstMonth = jd && jd.getFullYear() === year && jd.getMonth() === month - 1;
    if (!joiningBased && prorate && firstMonth && jd.getDate() > 1) {
      const days = daysInMonth - jd.getDate() + 1;
      const firstPart = Math.round((monthly * days) / daysInMonth);
      amount = firstPart + monthly * (cycle - 1);
      note = `Joined ${jd.getDate()} ${MONTHS[month - 1].slice(0, 3)} — ${days} of ${daysInMonth} days${cycle > 1 ? ` + ${cycle - 1} months` : ''}`;
    }
    let rent;
    try {
      rent = await Rent.create({
        tenantId: t._id,
        roomId: t.tenantProfile.roomId,
        month,
        year,
        periodMonths: cycle,
        note,
        rentAmount: amount,
        totalAmount: amount,
        dueDate: due,
        ...(datedTerms || {}),
      });
    } catch (err) {
      if (err?.code === 11000) { skipped++; continue; }
      throw err;
    }
    created++;
    await notify(t._id, {
      title: 'Rent generated',
      message: `Your rent for ${periodLabel(rent)} (₹${rent.rentAmount.toLocaleString('en-IN')}) is ready. Due by ${joiningBased ? new Date(rent.dueDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : dueLabel}.`,
      type: 'rent_due',
      link: '/tenant/rent',
    });
  }

  res.json({ success: true, data: { created, skipped, month, year } });
});

/** POST /api/rents/electricity (admin)
 *  Split a room's electricity bill across its active occupants and fold the
 *  per-head share into each tenant's rent invoice for the month.
 *  Body: { roomId, month, year, units?, ratePerUnit?, amount? }
 *  Total is `amount` if given, else units * ratePerUnit. Paid invoices are
 *  skipped (a closed invoice must not change). Missing invoices are created. */
export const applyElectricity = asyncHandler(async (req, res) => {
  const now = new Date();
  const settings = await getSettings();
  const joiningBased = settings.rent?.billingBasis === 'joining_date';
  const indiaToday = joiningDay(now);
  const roomId = req.body.roomId;
  const month = Number(req.body.month) || (joiningBased ? indiaToday.month : now.getMonth() + 1);
  const year = Number(req.body.year) || (joiningBased ? indiaToday.year : now.getFullYear());
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2020 || year > 2200) throw new ApiError(422, 'Choose a valid month and year');
  const units = Math.max(0, Number(req.body.units) || 0);
  const ratePerUnit = Math.max(0, Number(req.body.ratePerUnit) || 0);
  const amount = req.body.amount !== undefined ? Math.max(0, Number(req.body.amount)) : units * ratePerUnit;

  if (!roomId) throw new ApiError(400, 'roomId is required');
  if (amount <= 0) throw new ApiError(422, 'Provide a positive amount, or units and a rate per unit');

  const room = await Room.findById(roomId);
  if (!room) throw new ApiError(404, 'Room not found');

  const occupants = await User.find({
    role: 'tenant',
    isActive: true,
    'tenantProfile.status': 'active',
    'tenantProfile.roomId': roomId,
  });
  if (occupants.length === 0) throw new ApiError(422, 'This room has no active occupants to bill');

  // Split into whole rupees; the last occupant absorbs the rounding remainder.
  const base = Math.floor(amount / occupants.length);
  const remainder = amount - base * occupants.length;

  let charged = 0;
  let appliedTotal = 0;
  let skippedPaid = 0;
  let skippedNotDue = 0;
  const dueDay = Number(req.body.dueDay) || 5;
  if (joiningBased && occupants.some((t) => !joiningDay(t.tenantProfile?.joiningDate))) throw new ApiError(422, 'Set resident joining dates before billing electricity');
  for (let i = 0; i < occupants.length; i++) {
    const t = occupants[i];
    const share = base + (i === occupants.length - 1 ? remainder : 0);
    const datedTerms = joiningBased ? joiningRentTerms(t.tenantProfile, settings.rent, month, year) : null;
    if (joiningBased && (!datedTerms || datedTerms.periodStart > now)) { skippedNotDue++; continue; }
    const coveredBills = joiningBased ? await Rent.find({ tenantId: t._id, year: { $gte: year - 1, $lte: year } }).select('month year periodMonths') : [];
    const coveredBill = coveredBills.find((r) => {
      const start = r.year * 12 + r.month - 1;
      const target = year * 12 + month - 1;
      return target >= start && target < start + (r.periodMonths || 1);
    });
    let rent = coveredBill ? await Rent.findById(coveredBill._id) : await Rent.findOne({ tenantId: t._id, month: datedTerms?.month || month, year: datedTerms?.year || year });
    if (!rent) {
      rent = new Rent({
        tenantId: t._id,
        roomId,
        month,
        year,
        rentAmount: t.tenantProfile.rentAmount || 0,
        totalAmount: datedTerms?.rentAmount ?? t.tenantProfile.rentAmount ?? 0,
        dueDate: new Date(year, month - 1, dueDay),
        ...(datedTerms || {}),
      });
    }
    if (rent.status === 'paid') {
      skippedPaid++;
      continue;
    }
    rent.electricityCharge = share;
    rent.electricityMeta = { units, ratePerUnit, occupants: occupants.length };
    await rent.save();
    charged++;
    appliedTotal += share;
    await notify(t._id, {
      title: 'Electricity charge added',
      message: `₹${share} electricity for ${periodLabel(rent)} was added to your rent (Room ${room.roomNumber}).`,
      type: 'rent_due',
      link: '/tenant/rent',
    });
  }

  res.json({
    success: true,
    data: {
      roomNumber: room.roomNumber,
      month,
      year,
      total: amount,
      appliedTotal,
      occupants: occupants.length,
      perHead: base,
      charged,
      skippedPaid,
      skippedNotDue,
    },
  });
});

/** GET /api/rents?status=&month=&year=&tenantId=&page=&limit= */
export const listRents = asyncHandler(async (req, res) => {
  const { status, month, year, tenantId, claim, page = 1, limit = 50 } = req.query;
  const q = {};
  if (status) q.status = status;
  if (claim) q['claim.status'] = String(claim);
  if (month) q.month = Number(month);
  if (year) q.year = Number(year);
  if (tenantId) q.tenantId = tenantId;
  // Tenants only see their own rent
  if (req.user.role === 'tenant') q.tenantId = req.user._id;

  // Auto-flag overdue
  await Rent.updateMany(
    { status: 'pending', dueDate: { $lt: new Date() } },
    { $set: { status: 'overdue' } },
  );

  const [rents, total] = await Promise.all([
    Rent.find(q)
      .populate('tenantId', 'name email phone')
      .populate('roomId', 'roomNumber floor')
      .sort({ year: -1, month: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit)),
    Rent.countDocuments(q),
  ]);

  let nextRent = null;
  if (req.user.role === 'tenant') {
    const settings = await getSettings();
    if (settings.rent?.billingBasis === 'joining_date') {
      const [me, latest] = await Promise.all([
        User.findById(req.user._id).select('tenantProfile'),
        Rent.findOne({ tenantId: req.user._id }).sort({ year: -1, month: -1 }),
      ]);
      nextRent = nextJoiningRent(me?.tenantProfile, settings.rent, latest);
    }
  }
  res.json({ success: true, data: { rents, total, page: Number(page), limit: Number(limit), nextRent } });
});

/** GET /api/rents/:id */
export const getRent = asyncHandler(async (req, res) => {
  const rent = await Rent.findById(req.params.id)
    .populate('tenantId', 'name email phone')
    .populate('roomId', 'roomNumber floor roomType');
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (req.user.role === 'tenant' && String(rent.tenantId._id) !== String(req.user._id)) {
    throw new ApiError(403, 'Not your rent record');
  }
  res.json({ success: true, data: { rent } });
});

/** PUT /api/rents/:id  { lateFee, discount } (admin) — adjust amounts */
export const updateRent = asyncHandler(async (req, res) => {
  const rent = await Rent.findById(req.params.id);
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (rent.status === 'paid') throw new ApiError(422, 'Cannot adjust a paid rent');

  if (req.body.lateFee !== undefined) rent.lateFee = Math.max(0, Number(req.body.lateFee));
  if (req.body.discount !== undefined) rent.discount = Math.max(0, Number(req.body.discount));
  await rent.save();
  res.json({ success: true, data: { rent } });
});

/** PUT /api/rents/:id/mark-paid { method, transactionId } (admin) */
export const markPaid = asyncHandler(async (req, res) => {
  const rent = await Rent.findById(req.params.id).populate('tenantId').populate('roomId');
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (rent.status === 'paid') throw new ApiError(409, 'Already paid');

  const method = req.body.method || 'cash';
  const ref = String(req.body.transactionId || '').trim();
  if (ref && method !== 'cash') await assertUtrUnused(ref, rent._id);
  const result = await recordPayment(rent, {
    amount: req.body.amount,
    method,
    ref: ref || `MANUAL-${Date.now()}`,
  });
  res.json({ success: true, data: { rent, ...result } });
});

/** The same UPI reference can't pay two bills — stops a reused / fake UTR. */
export async function assertUtrUnused(utr, rentId) {
  const clean = String(utr).replace(/\s+/g, '').toUpperCase();
  if (!clean || clean.startsWith('MANUAL-') || clean.startsWith('UPI-')) return;
  const used = await Rent.findOne({
    _id: { $ne: rentId },
    $or: [{ 'claim.utr': clean }, { transactionId: clean }, { 'payments.ref': clean }],
  }).select('month year periodMonths tenantId').populate('tenantId', 'name');
  if (used) {
    throw new ApiError(409, `This UTR ${clean} was already used for ${used.tenantId?.name || 'another bill'} (${periodLabel(used)}). Ask for the correct UTR.`);
  }
  const paidBefore = await Payment.findOne({ rentId: { $ne: rentId }, gatewayPaymentId: clean }).select('_id');
  if (paidBefore) throw new ApiError(409, `This UTR ${clean} was already used for another payment. Ask for the correct UTR.`);
}

/** Adds a payment (full or part) to a bill. Full → marks paid + receipt. */
export async function recordPayment(rent, { amount, method, ref }) {
  // Validate before saving Rent: Payment schema validation happens later, and
  // must never leave an increased paid balance behind after a rejected request.
  if (!['cash', 'upi', 'card', 'bank_transfer', 'razorpay'].includes(method)) {
    throw new ApiError(422, 'Choose a valid payment method');
  }
  // UTRs are case-insensitive on the gateway; assertUtrUnused queries them uppercased, so store
  // the normalised form too — otherwise a lowercase ref here could be re-claimed later and slip
  // past the reuse guard.
  ref = String(ref || '').replace(/\s+/g, '').toUpperCase() || ref;
  if (method !== 'cash' && ref && (rent.payments || []).some((p) =>
    p.method !== 'cash' && String(p.ref || '').replace(/\s+/g, '').toUpperCase() === ref)) {
    throw new ApiError(409, 'This payment reference was already recorded on this bill. Refresh to see the remaining balance.');
  }
  const due = rentBalance(rent);
  let amt = amount === undefined || amount === null || amount === '' ? due : Math.round(Number(amount));
  if (!Number.isFinite(amt) || amt <= 0) throw new ApiError(422, 'Enter the amount received');
  if (amt > due) amt = due; // never record more than what is due
  rent.amountPaid = (rent.amountPaid || 0) + amt;
  rent.payments = [...(rent.payments || []), { amount: amt, method, ref, at: new Date() }];
  const full = rent.amountPaid >= rent.totalAmount;
  if (full) {
    rent.status = 'paid';
    rent.paymentMethod = method;
    rent.transactionId = ref;
    rent.paidAt = new Date();
    // Receipt PDF is built on demand (GET /rents/:id/receipt). Building it here cost
    // ~150-300 ms CPU per payment — seconds on Render's 0.1 CPU on rent day.
    rent.receiptUrl = null;
  }
  try {
    await rent.save();
  } catch (err) {
    // Two taps / two devices recorded the same bill at once: the first one won and
    // Mongoose's version check stopped the second, so nothing is counted twice.
    if (err?.name === 'VersionError') {
      throw new ApiError(409, 'This bill was just updated (maybe tapped twice). Nothing was recorded twice — refresh to see it.');
    }
    throw err;
  }
  await Payment.create({
    rentId: rent._id,
    tenantId: rent.tenantId._id || rent.tenantId,
    amount: amt,
    method,
    gatewayPaymentId: method === 'cash' ? undefined : ref,
    status: 'success',
  });
  const left = rentBalance(rent);
  await notify(rent.tenantId._id || rent.tenantId, full
    ? { title: 'Payment recorded ✅', message: `Your rent for ${periodLabel(rent)} is fully paid (₹${rent.totalAmount}).`, type: 'payment', link: '/tenant/rent' }
    : { title: 'Part payment recorded', message: `₹${amt} received for ${periodLabel(rent)}. ₹${left} still due.`, type: 'payment', link: '/tenant/rent' });
  return { received: amt, balance: full ? 0 : left, full };
}

/** POST /api/rents/:id/pay — tenant initiates online payment, returns order */
export const initiatePayment = asyncHandler(async (req, res) => {
  const rent = await Rent.findById(req.params.id);
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (String(rent.tenantId) !== String(req.user._id)) throw new ApiError(403, 'Not your rent record');
  if (rent.status === 'paid') throw new ApiError(409, 'Already paid');

  // No payment gateway → zero-fee direct UPI page (tenant pays owner, enters UTR, owner confirms).
  if (!gatewayLive() && process.env.NODE_ENV !== 'test') {
    if (!rent.payToken) { rent.payToken = crypto.randomBytes(12).toString('base64url'); await rent.save(); }
    return res.json({ success: true, data: { mode: 'upi', url: `/pay/${rent.payToken}` } });
  }

  const { mode, keyId, order } = await createOrder({
    amountInRupees: rentBalance(rent),
    receiptId: String(rent._id),
  });

  await Payment.create({
    rentId: rent._id,
    tenantId: req.user._id,
    amount: rentBalance(rent),
    method: 'razorpay',
    gatewayOrderId: order.id,
    status: 'created',
  });

  res.json({ success: true, data: { mode, keyId, order } });
});

/** GET /api/rents/:id/upi (tenant) — UPI deep-link + payee for a scan-to-pay QR.
 *  Payee details come from config (UPI_VPA / UPI_PAYEE_NAME), never hardcoded.
 *  In production UPI_VPA must be set or the QR is omitted. */
export const getUpiIntent = asyncHandler(async (req, res) => {
  const rent = await Rent.findById(req.params.id);
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (String(rent.tenantId) !== String(req.user._id)) throw new ApiError(403, 'Not your rent record');
  if (rent.status === 'paid') throw new ApiError(409, 'This rent is already paid');

  const isProd = process.env.NODE_ENV === 'production';
  const s = await getSettings();
  const vpa = s.payments?.upiVpa || process.env.UPI_VPA || (isProd ? '' : '');
  const payeeName = s.payments?.upiPayeeName || s.business?.name || process.env.UPI_PAYEE_NAME || process.env.BUSINESS_NAME || 'Kirayanama';
  if (!vpa) return res.json({ success: true, data: { configured: false } });

  const amount = Number(rentBalance(rent) || 0).toFixed(2);
  const note = `Rent ${periodLabel(rent)}`;
  const enc = encodeURIComponent;
  const intent =
    `upi://pay?pa=${enc(vpa)}&pn=${enc(payeeName)}&am=${amount}&cu=INR&tn=${enc(note)}&tr=${enc(String(rent._id))}`;

  res.json({ success: true, data: { configured: true, vpa, payeeName, amount, note, intent } });
});

/** POST /api/rents/:id/verify — payment callback verification */
export const verifyPayment = asyncHandler(async (req, res) => {
  const { orderId, paymentId, signature } = req.body;
  const rent = await Rent.findById(req.params.id).populate('tenantId').populate('roomId');
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (String(rent.tenantId._id) !== String(req.user._id)) throw new ApiError(403, 'Not your rent record');

  const payment = await Payment.findOne({ rentId: rent._id, gatewayOrderId: orderId });
  if (!payment) throw new ApiError(404, 'Payment order not found');
  // Idempotency / replay guard — never process the same payment twice.
  if (payment.status === 'success' || rent.status === 'paid') {
    throw new ApiError(409, 'This payment has already been processed');
  }

  const valid = verifySignature({ orderId, paymentId, signature });
  if (!valid) {
    payment.status = 'failed';
    payment.failureReason = 'Signature verification failed';
    await payment.save();
    throw new ApiError(400, 'Payment verification failed');
  }

  payment.status = 'success';
  payment.gatewayPaymentId = paymentId;
  payment.gatewaySignature = signature || null;
  await payment.save();

  rent.status = 'paid';
  rent.paymentMethod = 'razorpay';
  rent.transactionId = paymentId;
  rent.paidAt = new Date();
  rent.receiptUrl = await generateReceipt({ rent, tenant: rent.tenantId, room: rent.roomId });
  await rent.save();

  const label = periodLabel(rent);
  const tpl = emailTemplates.paymentReceipt(rent.tenantId.name, label, rent.totalAmount, paymentId);
  await sendEmail({ to: rent.tenantId.email, ...tpl });
  await notify(rent.tenantId._id, {
    title: 'Payment successful 🎉',
    message: `₹${rent.totalAmount} received for ${label}. Receipt is ready.`,
    type: 'payment',
    link: '/tenant/rent',
  });

  res.json({ success: true, data: { rent, paymentMode: paymentMode() } });
});

/** GET /api/rents/:id/receipt — download URL.
 *  Lazily generates the PDF for a paid rent that doesn't have one yet
 *  (e.g. seeded/imported records), so the receipt is always downloadable. */
export const getReceipt = asyncHandler(async (req, res) => {
  const rent = await Rent.findById(req.params.id)
    .populate('tenantId', 'name email')
    .populate('roomId', 'roomNumber floor roomType');
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (req.user.role === 'tenant' && String(rent.tenantId?._id) !== String(req.user._id)) {
    throw new ApiError(403, 'Not your rent record');
  }
  if (!rent.receiptUrl || !receiptFileExists(rent.receiptUrl)) {
    if (rent.status !== 'paid') throw new ApiError(404, 'Receipt is available once the rent is paid');
    rent.receiptUrl = await generateReceipt({ rent, tenant: rent.tenantId, room: rent.roomId });
    await rent.save();
  }
  res.json({ success: true, data: { receiptUrl: rent.receiptUrl } });
});

/** POST /api/rents/:id/remind { channel: 'whatsapp'|'sms'|'email' } (admin)
 *  WhatsApp/SMS: in free (link) mode returns a click-to-send URL the admin opens;
 *  in live mode (provider configured) it sends directly. Email sends immediately. */
export const remindRent = asyncHandler(async (req, res) => {
  const channel = String(req.body.channel || 'whatsapp').toLowerCase();
  const rent = await Rent.findById(req.params.id).populate('tenantId', 'name email phone');
  if (!rent) throw new ApiError(404, 'Rent record not found');
  const tenant = rent.tenantId;
  if (!tenant) throw new ApiError(422, 'This rent has no tenant attached');

  const label = periodLabel(rent);
  const dueDate = rent.dueDate ? new Date(rent.dueDate).toLocaleDateString('en-IN') : '';

  if (channel === 'email') {
    const tpl = emailTemplates.rentReminder(tenant.name, label, rentBalance(rent), dueDate);
    await sendEmail({ to: tenant.email, ...tpl });
    await notify(tenant._id, { title: 'Rent reminder', message: `₹${rentBalance(rent)} for ${label} is ${rent.status}.`, type: 'rent_due', link: '/tenant/rent' });
    return res.json({ success: true, data: { channel: 'email', mode: 'sent' } });
  }

  if (channel === 'whatsapp' || channel === 'sms') {
    if (!tenant.phone) throw new ApiError(422, `${tenant.name} has no phone number on file`);
    const s = await getSettings();
    const text = messageTemplates.rentReminder(tenant.name, label, rentBalance(rent), dueDate, payUrlFor(req, rent), s.business?.name);
    const result = channel === 'whatsapp'
      ? await sendWhatsApp({ to: tenant.phone, text })
      : await sendSms({ to: tenant.phone, text });
    // Only record a notification once the message is actually delivered (live mode);
    // in link mode the admin still has to tap "send", so we don't claim it was sent.
    if (result.sent) {
      await notify(tenant._id, { title: 'Rent reminder sent', message: `A ${label} rent reminder was sent via ${channel}.`, type: 'rent_due', link: '/tenant/rent' });
    }
    return res.json({ success: true, data: { channel, message: text, ...result } });
  }

  throw new ApiError(400, 'Invalid channel — use whatsapp, sms or email');
});

/** POST /api/rents/send-reminders (admin) — email + notify all pending/overdue */
export const sendReminders = asyncHandler(async (req, res) => {
  const { rentIds } = req.body || {};
  const query = { status: { $in: ['pending', 'overdue'] } };
  if (Array.isArray(rentIds) && rentIds.length) query._id = { $in: rentIds };
  const rents = await Rent.find(query).populate('tenantId', 'name email');
  let sent = 0;
  for (const rent of rents) {
    if (!rent.tenantId) continue;
    const label = periodLabel(rent);
    const tpl = emailTemplates.rentReminder(
      rent.tenantId.name,
      label,
      rentBalance(rent),
      rent.dueDate.toLocaleDateString('en-IN'),
    );
    await sendEmail({ to: rent.tenantId.email, ...tpl });
    await notify(rent.tenantId._id, {
      title: 'Rent reminder',
      message: `₹${rentBalance(rent)} for ${label} is ${rent.status}. Please pay soon.`,
      type: 'rent_due',
      link: '/tenant/rent',
    });
    sent++;
  }
  res.json({ success: true, data: { remindersSent: sent } });
});

/** GET /api/rents/:id/pay-link (admin) — private pay link + ready WhatsApp text. */
export const getPayLink = asyncHandler(async (req, res) => {
  const rent = await Rent.findById(req.params.id).populate('tenantId', 'name phone');
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (!rent.payToken) { rent.payToken = crypto.randomBytes(12).toString('base64url'); await rent.save(); }
  const s = await getSettings();
  const url = payUrlFor(req, rent);
  const dueDate = rent.dueDate ? new Date(rent.dueDate).toLocaleDateString('en-IN') : '';
  const text = messageTemplates.rentReminder(rent.tenantId?.name || '', periodLabel(rent), rentBalance(rent), dueDate, url, s.business?.name);
  res.json({ success: true, data: { url, text, whatsapp: rent.tenantId?.phone ? waLink(rent.tenantId.phone, text) : '' } });
});

/** PUT /api/rents/:id/claim/confirm (admin) — owner checked the UPI app; mark paid. */
export const confirmClaim = asyncHandler(async (req, res) => {
  const rent = await Rent.findById(req.params.id).populate('tenantId').populate('roomId');
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (rent.status === 'paid') throw new ApiError(409, 'Already paid');
  if (rent.claim?.status !== 'claimed') throw new ApiError(422, 'No payment claim to confirm');

  const claimed = rent.claim.amount || rentBalance(rent);
  const utr = rent.claim.utr || `UPI-${Date.now()}`;
  rent.claim.status = 'none';
  const result = await recordPayment(rent, { amount: claimed, method: 'upi', ref: utr });

  const s = await getSettings();
  const verifyUrl = `${publicBase(req)}/verify/${rent._id}`;
  const text = result.full
    ? messageTemplates.paymentReceived(rent.tenantId.name, periodLabel(rent), rent.totalAmount, verifyUrl, s.business?.name)
    : `Namaste ${rent.tenantId.name}, ₹${result.received} received for ${periodLabel(rent)}. ₹${result.balance} is still due. Thank you! — ${s.business?.name || 'PG'}`;
  res.json({ success: true, data: { rent, ...result, whatsapp: rent.tenantId.phone ? waLink(rent.tenantId.phone, text) : '' } });
});

/** PUT /api/rents/:id/claim/reject { note } (admin) — payment not found in UPI app. */
export const rejectClaim = asyncHandler(async (req, res) => {
  const rent = await Rent.findById(req.params.id);
  if (!rent) throw new ApiError(404, 'Rent record not found');
  if (rent.claim?.status !== 'claimed') throw new ApiError(422, 'No payment claim to reject');
  rent.claim.status = 'rejected';
  rent.claim.note = String(req.body?.note || 'Payment not received').slice(0, 200);
  await rent.save();
  await notify(rent.tenantId, { title: 'Payment not found', message: `Owner could not find UTR ${rent.claim.utr}. Please check and try again.`, type: 'rent_due', link: '/tenant/rent' });
  res.json({ success: true, data: { rent } });
});
