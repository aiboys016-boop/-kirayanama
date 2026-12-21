import mongoose from 'mongoose';
import { tenantPlugin } from '../lib/tenantPlugin.js';
import bcrypt from 'bcryptjs';

/**
 * Single User collection for all roles (admin / tenant / staff).
 * Role-specific data lives on the embedded tenantProfile / staffProfile
 * sub-documents — keeps auth in one place while letting each role carry
 * its own fields.
 */
const tenantProfileSchema = new mongoose.Schema(
  {
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null },
    joiningDate: { type: Date },
    moveOutDate: { type: Date, default: null },
    // Notice to leave — recorded with a timestamp so neither side can dispute it.
    notice: {
      givenAt: { type: Date, default: null },
      by: { type: String, enum: ['tenant', 'owner', null], default: null },
      reason: { type: String, default: '', maxlength: 300 },
    },
    // null = use the PG's default billing cycle (Settings → rent.cycleMonths).
    cycleMonths: { type: Number, enum: [1, 3, 6, 12, null], default: null },
    // Police-verification form details (Uttarakhand Police tenant verification).
    fatherName: { type: String, default: '', trim: true, maxlength: 100 },
    dateOfBirth: { type: Date, default: null },
    permanentAddress: { type: String, default: '', trim: true, maxlength: 400 },
    // College + course for students, or company for working people.
    college: { type: String, default: '', trim: true, maxlength: 150 },
    securityDeposit: { type: Number, default: 0, min: 0 },
    rentAmount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['active', 'inactive', 'moved_out'],
      default: 'active',
    },
    emergencyContact: {
      name: String,
      phone: String,
      relation: String,
    },
    guardianDetails: {
      name: String,
      phone: String,
      address: String,
    },
    idProof: {
      type: { type: String, enum: ['aadhaar', 'passport', 'driving_license', 'voter_id', 'other'] },
      number: String,
    },
    policeVerification: {
      type: String,
      enum: ['pending', 'submitted', 'verified'],
      default: 'pending',
    },
    agreementStatus: {
      type: String,
      enum: ['not_sent', 'sent', 'signed'],
      default: 'not_sent',
    },
  },
  { _id: false },
);

const staffProfileSchema = new mongoose.Schema(
  {
    staffType: {
      type: String,
      enum: ['maintenance', 'cleaning', 'security', 'cook', 'manager'],
    },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    salary: { type: Number, default: 0, min: 0 },
    joinedAt: { type: Date, default: Date.now },
    // Granular capabilities an admin has granted this staff member.
    permissions: { type: [String], default: [] },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 100 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email'],
    },
    phone: { type: String, trim: true, maxlength: 20 },
    password: { type: String, required: true, minlength: 8, select: false },
    role: {
      type: String,
      enum: ['admin', 'tenant', 'staff'],
      required: true,
      index: true,
    },
    profileImage: { type: String, default: '' },
    isActive: { type: Boolean, default: true },

    // ── Multi-business ownership ──────────────────────────
    // One owner can run several PG/hostel businesses from a single login.
    // orgId stays the "primary" (first) business for backward compatibility;
    // managedOrgIds holds every business the owner controls. The active
    // business per request is chosen via the X-Org-Id header (see auth
    // middleware) and defaults to orgId when the header is absent.
    managedOrgIds: { type: [mongoose.Schema.Types.ObjectId], ref: 'Organization', default: undefined },

    tenantProfile: { type: tenantProfileSchema, default: undefined },
    // Present only for a Manager / Warden: an admin who is NOT the owner.
    // The owner decides whether the manager can see money (profit, expenses,
    // reports, deposits, salaries). Billing, settings and managers stay owner-only.
    managerProfile: {
      type: new mongoose.Schema({ canSeeMoney: { type: Boolean, default: false }, since: { type: Date, default: Date.now } }, { _id: false }),
      default: undefined,
    },
    staffProfile: { type: staffProfileSchema, default: undefined },

    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    refreshTokenHash: { type: String, select: false }, // legacy single session
    refreshTokenHashes: { type: [String], select: false, default: undefined },

    // ── Two-factor auth (TOTP) ──────────────────────────────
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: String, select: false },              // base32; only while enabled
    mfaBackupCodes: { type: [String], select: false, default: undefined }, // sha256-hashed one-time codes

    // ── Brute-force lockout ─────────────────────────────────
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockedUntil: { type: Date, default: null, select: false },
  },
  { timestamps: true },
);

userSchema.index({ 'tenantProfile.roomId': 1 });
userSchema.index({ 'tenantProfile.status': 1 });

// Hash password on save when modified
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Multi-business safety net: orgId (primary business) is always present in
// managedOrgIds so the owner never loses access to their first business.
userSchema.pre('save', function (next) {
  if (this.orgId && !this.managedOrgIds?.some((id) => String(id) === String(this.orgId))) {
    this.managedOrgIds = [...(this.managedOrgIds || []), this.orgId];
  }
  next();
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

// Never leak secrets when serialising
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.password;
    delete ret.resetPasswordToken;
    delete ret.resetPasswordExpires;
    delete ret.refreshTokenHash;
    delete ret.refreshTokenHashes;
    delete ret.mfaSecret;
    delete ret.mfaBackupCodes;
    delete ret.failedLoginAttempts;
    delete ret.lockedUntil;
    return ret;
  },
});

userSchema.plugin(tenantPlugin);

export default mongoose.model('User', userSchema);
