import crypto from 'crypto';
import mongoose from 'mongoose';
import { joiningPeriodLabel } from '../lib/joiningRent.js';
import { tenantPlugin } from '../lib/tenantPlugin.js';

const rentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2020 },
    rentAmount: { type: Number, required: true, min: 0 },
    electricityCharge: { type: Number, default: 0, min: 0 },
    // How the electricity share was derived (for the invoice line-item detail).
    electricityMeta: {
      units: { type: Number, default: 0, min: 0 },
      ratePerUnit: { type: Number, default: 0, min: 0 },
      occupants: { type: Number, default: 0, min: 0 },
    },
    lateFee: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    // Part payments ("abhi ₹3000, baaki 10 tareekh ko"). Bill is paid when
    // amountPaid reaches totalAmount.
    amountPaid: { type: Number, default: 0, min: 0 },
    // 1 = monthly; 3 / 6 / 12 = one bill covers that many months.
    billingBasis: { type: String, enum: ['calendar', 'joining_date'], default: 'calendar' },
    periodStart: { type: Date, default: null },
    periodEnd: { type: Date, default: null },
    periodMonths: { type: Number, default: 1, min: 1, max: 12 },
    // Short explanation shown on the bill, e.g. "Joined 15 Dec — 17 of 31 days".
    note: { type: String, default: '', maxlength: 160 },
    payments: {
      type: [new mongoose.Schema({
        amount: { type: Number, min: 0 },
        method: { type: String },
        ref: { type: String, default: null },
        at: { type: Date, default: Date.now },
      }, { _id: false })],
      default: [],
    },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['pending', 'paid', 'overdue'],
      default: 'pending',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'card', 'bank_transfer', 'razorpay', null],
      default: null,
    },
    transactionId: { type: String, default: null },
    paidAt: { type: Date, default: null },
    receiptUrl: { type: String, default: null },
    // Kirayanama: private no-login pay link (/pay/:token) sent on WhatsApp.
    payToken: {
      type: String,
      index: true,
      default: () => crypto.randomBytes(12).toString('base64url'),
    },
    // Tenant says "I paid by UPI" + UTR → owner confirms or rejects.
    claim: {
      status: { type: String, enum: ['none', 'claimed', 'rejected'], default: 'none', index: true },
      utr: { type: String, default: null, trim: true, maxlength: 40 },
      amount: { type: Number, default: 0, min: 0 },
      at: { type: Date, default: null },
      note: { type: String, default: null, maxlength: 200 },
    },
  },
  { timestamps: true },
);

// One rent record per tenant per month
rentSchema.index({ tenantId: 1, month: 1, year: 1 }, { unique: true });

// Recompute total before save
rentSchema.pre('save', function (next) {
  this.totalAmount = Math.max(
    0,
    this.rentAmount + (this.electricityCharge || 0) + (this.lateFee || 0) - (this.discount || 0),
  );
  // A discount can make earlier part payments enough to close the bill.
  if (this.status !== 'paid' && (this.amountPaid || 0) > 0 && this.amountPaid >= this.totalAmount) {
    this.status = 'paid';
    this.paidAt = this.paidAt || new Date();
  }
  next();
});

const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS_LONG = ['January','February','March','April','May','June','July','August','September','October','November','December'];
/** "December 2026" or, for a multi-month bill, "Dec 2026 – Feb 2027". */
export function periodLabel(r) {
  const dated = joiningPeriodLabel(r);
  if (dated) return dated;
  const n = Number(r.periodMonths) || 1;
  if (n <= 1) return `${MONTHS_LONG[r.month - 1]} ${r.year}`;
  const endIdx = r.year * 12 + (r.month - 1) + (n - 1);
  const ey = Math.floor(endIdx / 12);
  const em = endIdx % 12;
  return `${MONTHS_SHORT[r.month - 1]} ${r.year} – ${MONTHS_SHORT[em]} ${ey}`;
}
export const rentBalance = (r) => Math.max(0, Math.round((Number(r.totalAmount) || 0) - (Number(r.amountPaid) || 0)));

rentSchema.set('toJSON', {
  transform(doc, ret) {
    ret.balance = ret.status === 'paid' ? 0 : rentBalance(ret);
    ret.periodLabel = periodLabel(ret);
    return ret;
  },
});

rentSchema.plugin(tenantPlugin);

export default mongoose.model('Rent', rentSchema);
