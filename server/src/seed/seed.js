/**
 * Seed script — demo data for Kirayanama (Haldwani girls PG).
 * Run standalone: `npm run seed` (uses MONGO_URI)
 * Or auto-runs on boot when USE_MEMORY_DB=true.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import Organization from '../models/Organization.js';
import { runWithTenant } from '../lib/tenantContext.js';
import { TRIAL_DAYS, TRIAL_PLAN } from '../lib/plans.js';
import User from '../models/User.js';
import Room from '../models/Room.js';
import Rent from '../models/Rent.js';
import Complaint from '../models/Complaint.js';
import Notice from '../models/Notice.js';
import Visitor from '../models/Visitor.js';
import FoodMenu from '../models/FoodMenu.js';
import Expense from '../models/Expense.js';
import Lead from '../models/Lead.js';
import Booking from '../models/Booking.js';
import Settings from '../models/Settings.js';
import Vendor from '../models/Vendor.js';
import WorkOrder from '../models/WorkOrder.js';
import Inspection, { DEFAULT_CHECKLIST } from '../models/Inspection.js';
import Attendance from '../models/Attendance.js';
import Asset from '../models/Asset.js';
import Approval from '../models/Approval.js';
import Agreement from '../models/Agreement.js';
import DepositLedger from '../models/DepositLedger.js';
import PgListing from '../models/PgListing.js';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export async function runSeed({ exitAfter = true } = {}) {
  if (!mongoose.connection.readyState) {
    const { connectDB } = await import('../config/db.js');
    await connectDB();
  }

  const already = await User.findOne({ email: 'owner@kirayanama.in' });
  if (already) {
    console.log('🌱 Seed skipped — demo data already present');
    if (exitAfter) process.exit(0);
    return;
  }

  console.log('🌱 Seeding demo data…');

  // ── Organization (multi-tenancy root) ─────────────────
  const org = await Organization.create({
    name: 'Shivalik Girls PG',
    slug: 'shivalik-girls-pg',
    email: 'shivalikpg.haldwani@gmail.com',
    phone: '+91 94120 00000',
    subscription: {
      planId: TRIAL_PLAN,
      status: 'trialing',
      trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86400000),
      history: [{ event: 'trial_started', planId: TRIAL_PLAN }],
    },
  });

  // Second business for the same owner (multi-business demo)
  const org2 = await Organization.create({
    name: 'Annapurna Girls PG',
    slug: 'annapurna-girls-pg',
    email: 'annapurnapg.haldwani@gmail.com',
    phone: '+91 94120 00002',
    subscription: {
      planId: TRIAL_PLAN,
      status: 'trialing',
      trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86400000),
      history: [{ event: 'trial_started', planId: TRIAL_PLAN }],
    },
  });

  // Everything below runs inside the org's tenant context, so the tenant
  // plugin stamps orgId on every document automatically.
  await runWithTenant(org._id, async () => {

  // ── Admin ──────────────────────────────────────────────
  const admin = await User.create({
    name: 'Rajendra Bisht',
    email: 'owner@kirayanama.in',
    phone: '+91 9412000001',
    password: 'Admin@123',
    role: 'admin',
    managedOrgIds: [org._id, org2._id],
  });

  // ── App settings (singleton) ──────────────────────────
  await Settings.create({
    key: 'app',
    business: { name: 'Shivalik Girls PG', address: 'Lane 3, near Mukhani Chauraha, Haldwani, Uttarakhand 263139', gstin: '', email: 'shivalikpg.haldwani@gmail.com', phone: '+91 94120 00000' },
    rent: { dueDay: 5, graceDays: 3, lateFeeMode: 'flat', lateFeeValue: 100, electricityRatePerUnit: 8 },
    deposit: { defaultMonths: 1, policyNote: 'Refundable within 15 days of move-out, after any deductions.' },
    payments: { upiVpa: 'pgowner.demo@okhdfcbank', upiPayeeName: 'Shivalik Girls PG' },
    notifications: { email: true, whatsapp: true, sms: true },
  });

  // ── Rooms (10) ────────────────────────────────────────
  const roomSpecs = [
    { roomNumber: '101', floor: 1, roomType: 'single', capacity: 1, rentAmount: 7500, facilities: ['AC', 'Attached bath', 'Wi-Fi'] },
    { roomNumber: '102', floor: 1, roomType: 'double', capacity: 2, rentAmount: 5500, facilities: ['Wi-Fi', 'Balcony'] },
    { roomNumber: '103', floor: 1, roomType: 'double', capacity: 2, rentAmount: 5500, facilities: ['Wi-Fi'] },
    { roomNumber: '104', floor: 1, roomType: 'triple', capacity: 3, rentAmount: 4500, facilities: ['Wi-Fi', 'Study table'] },
    { roomNumber: '201', floor: 2, roomType: 'single', capacity: 1, rentAmount: 8000, facilities: ['AC', 'Wi-Fi'] },
    { roomNumber: '202', floor: 2, roomType: 'double', capacity: 2, rentAmount: 5800, facilities: ['Wi-Fi'] },
    { roomNumber: '203', floor: 2, roomType: 'triple', capacity: 3, rentAmount: 4800, facilities: ['Wi-Fi', 'Balcony'] },
    { roomNumber: '204', floor: 2, roomType: 'dormitory', capacity: 8, rentAmount: 3800, facilities: ['Wi-Fi', 'Lockers', 'Study hall'] },
    { roomNumber: '301', floor: 3, roomType: 'single', capacity: 1, rentAmount: 8500, facilities: ['AC', 'Wi-Fi', 'Attached bath'] },
    { roomNumber: '302', floor: 3, roomType: 'double', capacity: 2, rentAmount: 6000, facilities: ['Wi-Fi'], status: 'maintenance' },
  ];
  const rooms = await Room.create(roomSpecs);
  const roomByNumber = Object.fromEntries(rooms.map((r) => [r.roomNumber, r]));

  // ── Tenants — fill rooms for a healthy demo occupancy (20 of 23 beds) ──
  // [roomNumber, occupants] — 302 is under maintenance, one dorm bed left vacant.
  const FILL = [
    ['101', 1], ['102', 2], ['103', 2], ['104', 3], ['201', 1],
    ['202', 2], ['203', 3], ['204', 5], ['301', 1],
  ];
  // First five names are kept stable (referenced by complaints/visitors below).
  const NAMES = [
    'Priya Joshi', 'Ananya Pant', 'Kavya Bisht', 'Riya Negi', 'Sakshi Rawat',
    'Neha Bhatt', 'Pooja Kandpal', 'Shruti Tiwari', 'Muskan Arya', 'Diksha Mehra',
    'Aditi Pandey', 'Khushi Bora', 'Tanya Joshi', 'Simran Kaur', 'Nikita Karki',
    'Bhawna Mehta', 'Isha Upreti', 'Komal Dhami', 'Ritika Bhandari', 'Shivani Adhikari',
  ];
  const tenants = [];
  let ni = 0;
  for (const [roomNo, count] of FILL) {
    const room = roomByNumber[roomNo];
    for (let j = 0; j < count; j++) {
      const name = NAMES[ni] || `Resident ${ni + 1}`;
      const email = ni === 0 ? 'tenant@kirayanama.in' : `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`;
      const tenant = await User.create({
        name,
        email,
        phone: `+91 98370${String(10000 + ni).slice(-5)}`,
        password: 'Tenant@123',
        role: 'tenant',
        tenantProfile: {
          roomId: room._id,
          joiningDate: new Date(Date.now() - (150 - ni * 5) * 24 * 3600 * 1000),
          securityDeposit: room.rentAmount,
          rentAmount: room.rentAmount,
          status: 'active',
          emergencyContact: { name: 'Papa', phone: '+91 9411100000', relation: 'parent' },
          idProof: { type: 'aadhaar', number: 'XXXX-XXXX-' + Math.floor(1000 + Math.random() * 9000) },
          policeVerification: ['verified', 'verified', 'submitted', 'pending'][ni % 4],
          agreementStatus: ['signed', 'signed', 'sent', 'not_sent'][ni % 4],
        },
      });
      room.assignedTenants.push(tenant._id);
      tenants.push(tenant);
      ni++;
    }
    room.currentOccupancy = count;
    room.status = count >= room.capacity ? 'occupied' : count > 0 ? 'partially_occupied' : 'vacant';
    await room.save();
  }

  // ── Staff (3) ─────────────────────────────────────────
  const staffSpecs = [
    { name: 'Kamla Devi (Warden)', email: 'staff@kirayanama.in', phone: '+91 9412000007', staffType: 'maintenance', perms: ['visitors.manage', 'complaints.manage', 'maintenance.manage', 'approvals.raise'] },
    { name: 'Bhupal Singh', email: 'bhupal@example.com', phone: '+91 9412000008', staffType: 'security', perms: ['visitors.manage'] },
    { name: 'Hema Didi', email: 'hema@example.com', phone: '+91 9412000009', staffType: 'cook', perms: ['complaints.manage'] },
  ];
  const staff = [];
  for (const s of staffSpecs) {
    staff.push(
      await User.create({
        name: s.name,
        email: s.email,
        phone: s.phone,
        password: 'Staff@123',
        role: 'staff',
        staffProfile: { staffType: s.staffType, status: 'active', salary: 9000, permissions: s.perms },
      }),
    );
  }

  // ── Rents — last 6 months, revenue ramping up; current month mostly paid ──
  const now = new Date();
  const cm = now.getMonth() + 1;
  const cy = now.getFullYear();
  const mkRent = (t, m, y, paid) => Rent.create({
    tenantId: t._id,
    roomId: t.tenantProfile.roomId,
    month: m,
    year: y,
    rentAmount: t.tenantProfile.rentAmount,
    totalAmount: t.tenantProfile.rentAmount,
    dueDate: new Date(y, m - 1, 5),
    status: paid ? 'paid' : 'pending',
    ...(paid
      ? {
          paymentMethod: Math.random() < 0.5 ? 'upi' : 'razorpay',
          transactionId: `SEED-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
          paidAt: new Date(y, m - 1, 4),
        }
      : {}),
  });

  // Past 5 months: a growing number of residents paid (upward revenue trend).
  const paidByOffset = { 5: 9, 4: 11, 3: 13, 2: 15, 1: 17 };
  for (const off of [5, 4, 3, 2, 1]) {
    const d = new Date(cy, cm - 1 - off, 1);
    const m = d.getMonth() + 1;
    const y = d.getFullYear();
    const k = paidByOffset[off];
    for (let i = 0; i < k && i < tenants.length; i++) await mkRent(tenants[i], m, y, true);
  }
  // Current month: first 2 residents pending (for the Pending KPI), the rest paid.
  for (let i = 0; i < tenants.length; i++) await mkRent(tenants[i], cm, cy, i >= 6);
  // Kirayanama demo: two residents already paid by UPI and sent their UTR —
  // they show up on the owner's "Aaj" screen as "confirm payment".
  for (const [idx, utr, hrs] of [[2, '434812907765', 3], [4, '434905118230', 20]]) {
    const r = await Rent.findOne({ tenantId: tenants[idx]._id, month: cm, year: cy });
    if (r) { r.claim = { status: 'claimed', utr, amount: r.totalAmount, at: new Date(Date.now() - hrs * 3600000) }; await r.save(); }
  }
  // One resident has given notice — leaving in 9 days (deposit settlement due).
  tenants[9].tenantProfile.moveOutDate = new Date(Date.now() + 9 * 86400000);
  await tenants[9].save();

  // ── Electricity — split two rooms' sub-meter bills into the current month ──
  const elecRooms = [
    { no: '102', units: 118, rate: 8 },
    { no: '203', units: 210, rate: 8 },
  ];
  for (const er of elecRooms) {
    const room = roomByNumber[er.no];
    const occ = await User.find({ role: 'tenant', 'tenantProfile.status': 'active', 'tenantProfile.roomId': room._id });
    if (!occ.length) continue;
    const total = er.units * er.rate;
    const base = Math.floor(total / occ.length);
    const remainder = total - base * occ.length;
    for (let i = 0; i < occ.length; i++) {
      const rent = await Rent.findOne({ tenantId: occ[i]._id, month: cm, year: cy });
      if (!rent) continue;
      rent.electricityCharge = base + (i === occ.length - 1 ? remainder : 0);
      rent.electricityMeta = { units: er.units, ratePerUnit: er.rate, occupants: occ.length };
      await rent.save();
    }
  }

  // ── Complaints (14 — realistic status mix, most resolved) ─────────────
  const complaintSpecs = [
    { title: 'Wi-Fi slow on 2nd floor', category: 'wifi', priority: 'high', tenant: 0, status: 'assigned', staff: 0 },
    { title: 'Tap leaking in bathroom', category: 'water', priority: 'medium', tenant: 1, status: 'in_progress', staff: 0 },
    { title: 'Tube light flickering', category: 'electricity', priority: 'low', tenant: 2, status: 'resolved', staff: 0, rating: 4, feedback: 'Fixed the same day, thanks!' },
    { title: 'Room cleaning skipped twice', category: 'cleaning', priority: 'medium', tenant: 3, status: 'resolved', staff: 0, rating: 5, feedback: 'Sorted out quickly.' },
    { title: 'Cupboard hinge broken', category: 'furniture', priority: 'low', tenant: 4, status: 'pending' },
    { title: 'Geyser not heating water', category: 'electricity', priority: 'high', tenant: 5, status: 'resolved', staff: 0, rating: 4 },
    { title: 'Bathroom drain blocked', category: 'water', priority: 'urgent', tenant: 6, status: 'resolved', staff: 0, rating: 3, feedback: 'Took a while but resolved.' },
    { title: 'Room 101 cooler not working', category: 'maintenance', priority: 'high', tenant: 0, status: 'in_progress', staff: 0 },
    { title: 'Main door lock is loose', category: 'security', priority: 'medium', tenant: 7, status: 'resolved', staff: 1, rating: 5, feedback: 'Replaced promptly.' },
    { title: 'Dinner quality dropped this week', category: 'food', priority: 'medium', tenant: 8, status: 'rejected', remarks: 'Menu reviewed with the cook; portions and spice levels adjusted.' },
    { title: "Window won't close fully", category: 'furniture', priority: 'low', tenant: 9, status: 'resolved', staff: 0, rating: 4 },
    { title: 'Wi-Fi router needs a restart', category: 'wifi', priority: 'low', tenant: 10, status: 'resolved', staff: 0, rating: 5 },
    { title: 'Cockroaches in shared kitchen', category: 'cleaning', priority: 'high', tenant: 11, status: 'pending' },
    { title: 'Hot water timing too short', category: 'water', priority: 'low', tenant: 12, status: 'resolved', staff: 0, rating: 4 },
  ];
  for (let ci = 0; ci < complaintSpecs.length; ci++) {
    const c = complaintSpecs[ci];
    const t = tenants[c.tenant];
    await Complaint.create({
      title: c.title,
      description: `${c.title}. Please look into this when possible.`,
      category: c.category,
      priority: c.priority,
      tenantId: t._id,
      roomId: t.tenantProfile.roomId,
      assignedStaffId: c.staff !== undefined ? staff[c.staff]._id : null,
      status: c.status,
      rating: c.rating || null,
      ...(c.feedback ? { tenantFeedback: c.feedback } : {}),
      ...(c.remarks ? { adminRemarks: c.remarks } : {}),
      resolvedAt: c.status === 'resolved' ? new Date(Date.now() - (ci + 1) * 2 * 24 * 3600 * 1000) : null,
    });
  }

  // ── Notices (5) ───────────────────────────────────────
  await Notice.create([
    { title: 'Water supply maintenance on Sunday', content: 'Water will be unavailable 10am–1pm this Sunday due to tank cleaning.', category: 'maintenance', priority: 'important', isPinned: true, targetAudience: 'all', createdBy: admin._id },
    { title: 'Rent due reminder', content: 'Monthly rent is due by the 5th. Late fee ₹100 after the 8th. Pay by UPI link sent on WhatsApp.', category: 'rent', priority: 'normal', targetAudience: 'tenants', createdBy: admin._id },
    { title: 'Gate closing time 9:30 pm', content: 'Main gate will close at 9:30 pm. Late entry only with prior information to warden didi.', category: 'general', priority: 'normal', targetAudience: 'all', createdBy: admin._id },
    { title: 'Visitors policy update', content: 'All visitors must be pre-registered by tenants. Entry only with security verification.', category: 'rules', priority: 'important', targetAudience: 'all', createdBy: admin._id },
    { title: 'Diwali dinner special 🎉', content: 'Special festive dinner on Diwali night. Veg thali + sweets for everyone!', category: 'food', priority: 'normal', targetAudience: 'tenants', createdBy: admin._id },
  ]);

  // ── Visitors — realistic mix: checked-out, inside now, expected, rejected ──
  const H = 3600 * 1000;
  const visitorSpecs = [
    { t: 0, name: 'Mr. Joshi (Papa)', phone: '+91 9222200001', purpose: 'Family visit', exp: -5 * H, status: 'checked_out', entry: -5 * H, exit: -2 * H },
    { t: 2, name: 'Sunita Pant', phone: '+91 9222200002', purpose: 'Parents visiting', exp: -4 * H, status: 'checked_out', entry: -4 * H, exit: -1 * H },
    { t: 5, name: 'Amazon delivery', phone: '+91 9222200003', purpose: 'Parcel handover', exp: -3 * H, status: 'checked_out', entry: -3 * H, exit: -2.9 * H },
    { t: 1, name: 'Meenakshi (friend)', phone: '+91 9222200004', purpose: 'Friend dropping by', exp: -2 * H, status: 'checked_in', entry: -2 * H, exit: null },
    { t: 7, name: 'Mrs. Bisht (Mummy)', phone: '+91 9222200005', purpose: 'Relative', exp: -1 * H, status: 'checked_in', entry: -1 * H, exit: null },
    { t: 3, name: 'Mr. Negi', phone: '+91 9222200006', purpose: 'Family visit', exp: 3 * H, status: 'expected' },
    { t: 9, name: 'Ritu Arya', phone: '+91 9222200007', purpose: 'Document handover', exp: 5 * H, status: 'expected' },
    { t: 4, name: 'Ramesh Electrician', phone: '+91 9222200008', purpose: 'Maintenance vendor', exp: 26 * H, status: 'expected' },
    { t: 6, name: 'Unlisted caller', phone: '+91 9222200009', purpose: 'Unannounced', exp: -6 * H, status: 'rejected' },
  ];
  for (const v of visitorSpecs) {
    await Visitor.create({
      tenantId: tenants[v.t]._id,
      visitorName: v.name,
      visitorPhone: v.phone,
      purpose: v.purpose,
      expectedDateTime: new Date(now.getTime() + v.exp),
      entryTime: v.entry != null ? new Date(now.getTime() + v.entry) : null,
      exitTime: v.exit != null ? new Date(now.getTime() + v.exit) : null,
      status: v.status,
      approvedBy: v.status === 'checked_in' || v.status === 'checked_out' ? admin._id : null,
    });
  }

  // ── Food menu (current week) ──────────────────────────
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  const menus = [
    ['Poha + Tea', 'Dal, Rice, Roti, Bhindi Sabzi', 'Samosa + Chai', 'Paneer Butter Masala, Roti, Rice'],
    ['Aloo Puri + Chai', 'Rajma Chawal, Salad', 'Biscuits + Tea', 'Veg Pulao, Raita, Papad'],
    ['Aloo Paratha + Curd', 'Chole, Rice, Roti', 'Pakora + Chai', 'Dal Tadka, Jeera Rice, Roti'],
    ['Poha + Jalebi', 'Pahadi Kadhi, Rice, Aloo Gutke', 'Fruit Chaat', 'Veg Biryani, Raita'],
    ['Bread Omelette / Toast', 'Bhatt ki Churdkani, Rice, Roti', 'Bun Samosa', 'Matar Paneer, Roti, Rice'],
    ['Chhole Bhature', 'Veg Thali Special', 'Maggi + Tea', 'Pav Bhaji'],
    ['Chole Kulche', 'Sunday Special: Paneer Thali', 'Cake + Juice', 'Fried Rice + Manchurian'],
  ];
  // Resident food feedback (drives the avg rating + most-liked/disliked).
  const FB = {
    0: [{ t: 1, meal: 'lunch', r: 5, c: 'Loved the paneer butter masala' }, { t: 3, meal: 'dinner', r: 4 }],
    1: [{ t: 2, meal: 'breakfast', r: 4 }, { t: 5, meal: 'lunch', r: 3, c: 'Rajma was a bit bland' }],
    2: [{ t: 4, meal: 'dinner', r: 5, c: 'Dal tadka was great' }, { t: 7, meal: 'snacks', r: 2, c: 'Pakoras were cold' }],
    3: [{ t: 6, meal: 'lunch', r: 4 }, { t: 8, meal: 'dinner', r: 5 }],
    4: [{ t: 9, meal: 'dinner', r: 4, c: 'Matar paneer 👍' }],
    5: [{ t: 10, meal: 'lunch', r: 5, c: 'Thali special was 🔥' }],
    6: [{ t: 0, meal: 'lunch', r: 4, c: 'Sunday thali was nice' }],
  };
  for (let i = 0; i < 7; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    await FoodMenu.create({
      day: DAYS[i],
      date,
      breakfast: menus[i][0],
      lunch: menus[i][1],
      snacks: menus[i][2],
      dinner: menus[i][3],
      feedback: (FB[i] || []).map((f) => ({
        tenantId: tenants[f.t]._id,
        meal: f.meal,
        rating: f.r,
        comment: f.c || '',
        at: new Date(date.getTime() + 13 * 3600 * 1000),
      })),
    });
  }

  // ── Expenses — last 6 months of operating costs (keeps P&L positive) ──
  // One predictable set per month so the P&L trend reads cleanly against the
  // rising rent income seeded above.
  const expenseFor = (off) => {
    const d = new Date(cy, cm - 1 - off, 1);
    const m = d.getMonth();
    const y = d.getFullYear();
    const at = (day) => new Date(y, m, day);
    const rows = [
      { category: 'salaries', amount: 27000, vendor: 'Monthly salary', note: 'Warden, cook & guard', date: at(1) },
      { category: 'utilities', amount: 6500 + off * 400, vendor: 'UPCL bijli bill', note: 'Electricity + water', date: at(7) },
      { category: 'supplies', amount: 9000 + off * 300, vendor: 'Pant Kirana Store, Mukhani', note: 'Kitchen & cleaning supplies', date: at(12) },
      { category: 'maintenance', amount: 3000 + (off % 3) * 2500, vendor: 'Local plumber / electrician', note: 'Plumbing & electrical repairs', date: at(18) },
    ];
    if (off === 0 || off === 3) {
      rows.push({ category: 'marketing', amount: 2500, vendor: 'Justdial listing', note: 'Listing renewal', date: at(9) });
    }
    return rows;
  };
  for (const off of [5, 4, 3, 2, 1, 0]) {
    for (const r of expenseFor(off)) await Expense.create({ ...r, createdBy: admin._id });
  }

  // ── Leads — a populated CRM pipeline across every stage ───────────────
  const day = 24 * 3600 * 1000;
  const leadSpecs = [
    { name: 'Aakriti Sharma', phone: '+91 9812000001', email: 'rahul.d@example.com', source: 'website', stage: 'new', budget: 8000, note: 'Single room chahiye next month se, MBPG student.', followUpAt: new Date(Date.now() + 2 * day) },
    { name: 'Sneha Pandey', phone: '+91 9812000002', email: 'sara.t@example.com', source: 'website', stage: 'new', budget: 7000, note: 'Booking page se enquiry. Nursing student, STH.' },
    { name: 'Jyoti Rawat', phone: '+91 9812000003', source: 'walk_in', stage: 'new', budget: 6000, note: 'Mummy ke saath aayi thi, triple sharing.' },
    { name: 'Kritika Joshi', phone: '+91 9812000004', email: 'pooja.h@example.com', source: 'referral', stage: 'contacted', budget: 9000, note: 'Priya Joshi ki friend. Called, interested.', followUpAt: new Date(Date.now() + 1 * day) },
    { name: 'Varsha Mehra', phone: '+91 9812000005', source: 'social', stage: 'contacted', budget: 7500, note: 'Instagram se dekha. Video call pe room dekhna hai.' },
    { name: 'Anjali Tamta', phone: '+91 9812000006', email: 'ananya.r@example.com', source: 'website', stage: 'visit_scheduled', budget: 9500, note: 'Visit booked for this weekend.', followUpAt: new Date(Date.now() + 3 * day) },
    { name: 'Himani Bora', phone: '+91 9812000007', source: 'referral', stage: 'visit_scheduled', budget: 7000, note: 'Coming with parents to see the property.', followUpAt: new Date(Date.now() + 4 * day) },
    { name: 'Tanuja Kandpal', phone: '+91 9812000008', email: 'tanuja.k@example.com', source: 'website', stage: 'token_paid', budget: 9000, note: 'Paid ₹2000 token to block room 201.' },
    { name: 'Mansi Gupta', phone: '+91 9812000009', email: 'manish.g@example.com', source: 'walk_in', stage: 'converted', budget: 6000, note: 'Moved in last week — converted to resident.' },
    { name: 'Deepa Karki', phone: '+91 9812000010', source: 'social', stage: 'lost', budget: 5000, note: 'College ke paas wala PG le liya. Budget kam tha.' },
  ];
  for (const l of leadSpecs) await Lead.create({ ...l, createdBy: admin._id });

  // ── Bookings — a reservation pipeline holding beds in the dorm (204) ──
  const r204 = roomByNumber['204'];
  await Booking.create([
    {
      name: 'Tanuja Kandpal', phone: '+91 9812000008', email: 'tanuja.k@example.com',
      roomId: r204._id, moveInDate: new Date(Date.now() + 3 * day),
      rentAmount: r204.rentAmount, securityDeposit: r204.rentAmount, tokenAmount: 2000,
      status: 'reserved', note: 'Paid ₹2000 token to block a dorm bed.', createdBy: admin._id,
    },
    {
      name: 'Varsha Mehra', phone: '+91 9812000005',
      roomId: r204._id, moveInDate: new Date(Date.now() + 7 * day),
      rentAmount: r204.rentAmount, securityDeposit: r204.rentAmount, tokenAmount: 3000,
      status: 'confirmed', note: 'Token cleared. Moving in next week.', createdBy: admin._id,
    },
    {
      name: 'Deepa Karki', phone: '+91 9812000010',
      roomId: r204._id, moveInDate: new Date(Date.now() - 2 * day),
      rentAmount: r204.rentAmount, securityDeposit: 0, tokenAmount: 0,
      status: 'cancelled', note: 'Chose a closer PG.', createdBy: admin._id,
    },
  ]);

  // ── Vendors + work orders (maintenance) ──────────────────
  const vendors = await Vendor.create([
    { name: 'Spark Electricals', category: 'electrical', phone: '+91 90000 30001', email: 'spark@example.com', createdBy: admin._id },
    { name: 'FlowFix Plumbing', category: 'plumbing', phone: '+91 90000 30002', createdBy: admin._id },
    { name: 'BrightClean Services', category: 'cleaning', phone: '+91 90000 30003', createdBy: admin._id },
    { name: 'CityNet Broadband', category: 'internet', phone: '+91 90000 30004', email: 'support@citynet.example.com', createdBy: admin._id },
    { name: 'PestAway', category: 'pest_control', phone: '+91 90000 30005', isActive: false, createdBy: admin._id },
  ]);
  const vByCat = Object.fromEntries(vendors.map((v) => [v.category, v]));
  await WorkOrder.create([
    { title: 'Replace tube light in Room 204', category: 'electrical', priority: 'low', status: 'open', roomId: roomByNumber['204']._id, createdBy: admin._id },
    { title: 'Leaking tap — 2nd floor bathroom', category: 'plumbing', priority: 'high', status: 'assigned', vendorId: vByCat.plumbing._id, roomId: roomByNumber['203']._id, scheduledFor: new Date(Date.now() + 1 * day), createdBy: admin._id },
    { title: 'Monthly pest control — common areas', category: 'pest_control', priority: 'medium', status: 'in_progress', vendorId: vByCat.pest_control._id, scheduledFor: new Date(Date.now()), createdBy: admin._id },
    { title: 'Fix Wi-Fi router in lobby', category: 'internet', priority: 'medium', status: 'completed', vendorId: vByCat.internet._id, cost: 1200, completedAt: new Date(Date.now() - 3 * day), createdBy: admin._id },
  ]);

  // ── Move-out queue — two former residents for the settlement demo ─────
  // These are NOT counted in room occupancy; they reference a former room only
  // for display. One awaits settlement (with a deduction), one is fully closed.
  const mohit = await User.create({
    name: 'Monika Agarwal',
    email: 'mohit.agarwal@example.com',
    phone: '+91 9000022001',
    password: 'Tenant@123',
    role: 'tenant',
    tenantProfile: {
      roomId: roomByNumber['102']._id,
      joiningDate: new Date(Date.now() - 220 * day),
      moveOutDate: new Date(Date.now() - 6 * day),
      securityDeposit: 9000,
      rentAmount: 7000,
      status: 'moved_out',
      idProof: { type: 'aadhaar', number: 'XXXX-XXXX-4821' },
      policeVerification: 'verified',
      agreementStatus: 'signed',
    },
  });
  await DepositLedger.create({
    tenantId: mohit._id,
    entries: [
      { type: 'deposit', amount: 9000, reason: 'Opening security deposit', at: new Date(Date.now() - 220 * day) },
      { type: 'deduction', amount: 1500, reason: 'Wall repainting & minor repairs', at: new Date(Date.now() - 5 * day) },
    ],
  });

  const kavya = await User.create({
    name: 'Kavita Negi',
    email: 'kavya.nair@example.com',
    phone: '+91 9000022002',
    password: 'Tenant@123',
    role: 'tenant',
    tenantProfile: {
      roomId: roomByNumber['203']._id,
      joiningDate: new Date(Date.now() - 300 * day),
      moveOutDate: new Date(Date.now() - 40 * day),
      securityDeposit: 6200,
      rentAmount: 6200,
      status: 'moved_out',
      idProof: { type: 'aadhaar', number: 'XXXX-XXXX-7733' },
      policeVerification: 'verified',
      agreementStatus: 'signed',
    },
  });
  await DepositLedger.create({
    tenantId: kavya._id,
    entries: [
      { type: 'deposit', amount: 6200, reason: 'Opening security deposit', at: new Date(Date.now() - 300 * day) },
      { type: 'refund', amount: 6200, reason: 'Move-out settlement refund', at: new Date(Date.now() - 38 * day) },
    ],
    settledAt: new Date(Date.now() - 38 * day),
  });

  // ── Staff attendance (last 6 days, with shifts as the roster) ────────
  const attDocs = [];
  for (let d = 1; d <= 6; d++) {
    const dy = new Date(); dy.setDate(dy.getDate() - d); dy.setHours(0, 0, 0, 0);
    staff.forEach((s, i) => {
      const t = s.staffProfile?.staffType;
      const shift = t === 'security' ? 'night' : t === 'cook' ? 'morning' : 'general';
      const status = i === 1 && d === 3 ? 'absent' : 'present';
      attDocs.push({ staffId: s._id, date: dy, status, shift, markedBy: admin._id });
    });
  }
  await Attendance.insertMany(attDocs);

  // ── Asset register (furniture / appliances) ──────────────
  await Asset.create([
    { name: 'Single bed', category: 'furniture', roomId: roomByNumber['101']._id, condition: 'good', purchaseCost: 6000, purchaseDate: new Date(Date.now() - 200 * day), createdBy: admin._id },
    { name: 'Mattress', category: 'bedding', roomId: roomByNumber['101']._id, condition: 'good', purchaseCost: 3500, createdBy: admin._id },
    { name: 'Cooler', category: 'appliance', roomId: roomByNumber['101']._id, condition: 'fair', purchaseCost: 7000, createdBy: admin._id },
    { name: 'Wardrobe', category: 'furniture', roomId: roomByNumber['102']._id, condition: 'good', purchaseCost: 8000, createdBy: admin._id },
    { name: 'Study table & chair', category: 'furniture', roomId: roomByNumber['104']._id, quantity: 3, condition: 'good', purchaseCost: 9000, createdBy: admin._id },
    { name: 'Geyser', category: 'appliance', roomId: roomByNumber['201']._id, condition: 'damaged', status: 'under_repair', purchaseCost: 7000, createdBy: admin._id },
    { name: 'Bunk beds', category: 'furniture', roomId: roomByNumber['204']._id, quantity: 4, condition: 'good', purchaseCost: 40000, createdBy: admin._id },
    { name: 'Water purifier (RO)', category: 'appliance', location: 'Common area', condition: 'good', purchaseCost: 12000, createdBy: admin._id },
    { name: 'Refrigerator', category: 'appliance', location: 'Common kitchen', condition: 'good', purchaseCost: 18000, createdBy: admin._id },
    { name: 'Washing machine', category: 'appliance', location: 'Laundry', condition: 'fair', purchaseCost: 22000, createdBy: admin._id },
    { name: 'CCTV cameras', category: 'safety', location: 'Building', quantity: 6, condition: 'good', purchaseCost: 24000, createdBy: admin._id },
    { name: 'Fire extinguishers', category: 'safety', location: 'Each floor', quantity: 3, condition: 'good', purchaseCost: 4500, createdBy: admin._id },
    { name: 'Sofa set', category: 'furniture', location: 'Lobby', condition: 'good', purchaseCost: 25000, createdBy: admin._id },
    { name: 'Old microwave', category: 'kitchen', location: 'Store', condition: 'damaged', status: 'retired', purchaseCost: 6000, createdBy: admin._id },
  ]);

  // ── Approval requests ────────────────────────────────────
  await Approval.create([
    { type: 'purchase', title: 'New mattresses for dorm 204', amount: 14000, expenseCategory: 'supplies', reason: 'Two mattresses worn out', requestedBy: staff[0]._id, status: 'pending' },
    { type: 'expense', title: 'Plumber call-out — urgent leak', amount: 1500, expenseCategory: 'maintenance', reason: 'Bathroom leak on the 2nd floor', requestedBy: staff[1]._id, status: 'approved', decidedBy: admin._id, decidedAt: new Date(Date.now() - 2 * day), decisionNote: 'Approved — go ahead.' },
    { type: 'discount', title: '₹500 goodwill discount — Room 203', amount: 500, reason: 'Wi-Fi outage compensation', requestedBy: staff[0]._id, status: 'rejected', decidedBy: admin._id, decidedAt: new Date(Date.now() - 1 * day), decisionNote: 'Handle via complaint resolution instead.' },
  ]);

  // ── Rental agreements (one to sign, one already signed) ──
  const agT0 = tenants[0].tenantProfile;
  const agT2 = tenants[2].tenantProfile;
  await Agreement.create([
    { tenantId: tenants[0]._id, roomId: agT0.roomId, rentAmount: agT0.rentAmount, depositAmount: agT0.securityDeposit, dueDay: 5, startDate: agT0.joiningDate, durationMonths: 11, status: 'sent', createdBy: admin._id },
    { tenantId: tenants[2]._id, roomId: agT2.roomId, rentAmount: agT2.rentAmount, depositAmount: agT2.securityDeposit, dueDay: 5, startDate: agT2.joiningDate, durationMonths: 11, status: 'signed', signedAt: new Date(Date.now() - 100 * day), signerName: tenants[2].name, createdBy: admin._id },
  ]);
  await User.findByIdAndUpdate(tenants[0]._id, { 'tenantProfile.agreementStatus': 'sent' });
  await User.findByIdAndUpdate(tenants[2]._id, { 'tenantProfile.agreementStatus': 'signed' });

  // ── Inspections (move-in / move-out condition reports) ──────────────
  await Inspection.create([
    {
      type: 'move_in', tenantId: tenants[1]._id, roomId: tenants[1].tenantProfile.roomId,
      status: 'completed', completedAt: new Date(Date.now() - 140 * day), inspectedBy: admin._id,
      items: DEFAULT_CHECKLIST.map((label) => ({ label, condition: 'good', note: '', deduction: 0 })),
      overallNote: 'Room handed over in good condition at move-in.',
    },
    {
      type: 'move_out', tenantId: mohit._id, roomId: mohit.tenantProfile.roomId,
      status: 'draft', inspectedBy: admin._id,
      items: DEFAULT_CHECKLIST.map((label) => ({ label, condition: 'good', note: '', deduction: 0 })),
    },
  ]);

  // ── Discovery listings (Find PG page, Haldwani cluster) ───────────────────
  // Curated, food-first entries served by GET /api/public/pgs. The owner
  // manages these from the Kirayanama admin; the discovery page reads them.
  await PgListing.deleteMany({});
  await PgListing.insertMany([
    {
      name: 'Petals Girls PG', slug: 'petals-girls-pg',
      gender: 'girls', type: 'PG', verified: true, availability: 'available',
      cover: 'linear-gradient(135deg,#f3c2d8,#d98cb4)',
      price: 6500, deposit: 5000, notice: 15, food: 'Included', foodPrice: 0, foodRate: 4.8,
      foodline: 'Home-style · 3 meals · veg + non-veg',
      distanceKm: 0.4, distance: '0.4 km · MBGPG', eta: '5 min walk', cluster: 'Haldwani',
      tags: ['Girls', 'Single · Double', 'Wi-Fi', '24×7 Security'],
      sharing: ['Single', 'Double'],
      amenities: ['Wi-Fi', 'Power Backup', '24×7 Security', 'Laundry', 'Geyser'],
      meals: [
        { time: '7–9 AM', emoji: '🍳', items: 'Poha, upma, tea' },
        { time: '1–2 PM', emoji: '🍛', items: 'Dal, sabji, roti' },
        { time: '8–9 PM', emoji: '🍲', items: 'Curries, rice' },
        { time: 'Evening', emoji: '🥤', items: 'Chai, bites' },
      ],
      menu: [
        { emoji: '🥞', name: 'Poha / Upma', slot: 'breakfast', price: 'Included' },
        { emoji: '🍛', name: 'Dal Tadka + Sabji', slot: 'lunch', price: 'Included' },
        { emoji: '🥙', name: 'Mix Veg Curry', slot: 'dinner', price: 'Included' },
        { emoji: '🍚', name: 'Jeera Rice', slot: 'dinner', price: 'Included' },
      ],
      reviews: [
        { name: 'Anjali', rating: 5, text: 'Food hamesha consistent raha, mom-like laga. MBGPG se 5 min ki walk.', ago: '6 months ago' },
        { name: 'Sakshi', rating: 5, text: 'Single room clean hai, security theek. Food best.', ago: '3 months ago' },
      ],
      feats: ['Verified by team', 'Direct owner — no broker', 'Real photos', 'Refundable deposit'],
      owner: 'Neeru Verma', phone: '8449695600',
    },
    {
      name: 'Shivalik Girls PG', slug: 'shivalik-girls-pg', orgId: org._id,
      gender: 'girls', type: 'PG', verified: true, availability: 'limited',
      cover: 'linear-gradient(135deg,#bcd6ff,#7fa8e8)',
      price: 5800, deposit: 4000, notice: 30, food: 'Included', foodPrice: 0, foodRate: 4.6,
      foodline: 'Veg thali · 3 meals',
      distanceKm: 0.7, distance: '0.7 km · MBGPG', eta: '8 min walk', cluster: 'Haldwani',
      tags: ['Girls', 'Triple sharing', 'Wi-Fi', 'Near coaching'],
      sharing: ['Triple'],
      amenities: ['Wi-Fi', 'Power Backup', 'Parking', 'Laundry'],
      meals: [
        { time: '7–9 AM', emoji: '🍳', items: 'Paratha, achar' },
        { time: '1–2 PM', emoji: '🍛', items: 'Thal complete' },
        { time: '8–9 PM', emoji: '🍲', items: 'Thal complete' },
        { time: 'Evening', emoji: '🥤', items: 'Coffee' },
      ],
      menu: [
        { emoji: '🫓', name: 'Aloo / Gobi Paratha', slot: 'breakfast', price: 'Included' },
        { emoji: '🍛', name: 'Rice + Dal + 2 Sabji', slot: 'lunch', price: 'Included' },
        { emoji: '🥘', name: 'Mixed Veg Curry', slot: 'dinner', price: 'Included' },
      ],
      reviews: [
        { name: 'Sneha', rating: 4, text: 'Budget friendly, thali ka food badhiya. Coaching ke liye theek hai.', ago: '4 months ago' },
      ],
      feats: ['Verified', 'Direct owner', 'Home food', 'No advance trap'],
      owner: 'Priya Joshi', phone: '9837010000',
    },
    {
      name: 'Vaishnav Boys PG', slug: 'vaishnav-boys-pg',
      gender: 'boys', type: 'PG', verified: true, availability: 'available',
      cover: 'linear-gradient(135deg,#bcd6ff,#5f8fd8)',
      price: 4500, deposit: 3000, notice: 15, food: 'Optional', foodPrice: 80, foodRate: 4.3,
      foodline: 'Mess optional · non-veg available',
      distanceKm: 1.2, distance: '1.2 km · MBGPG', eta: '12 min walk', cluster: 'Haldwani',
      tags: ['Boys', 'Double sharing', 'Wi-Fi', 'Laundry'],
      sharing: ['Double'],
      amenities: ['Wi-Fi', 'Power Backup', 'Laundry', 'Fan'],
      meals: [
        { time: '7–9 AM', emoji: '🍳', items: 'Idli, vada' },
        { time: '1–2 PM', emoji: '🍛', items: 'Non-veg thali' },
        { time: '8–9 PM', emoji: '🍲', items: 'Non-veg dinner' },
        { time: 'Evening', emoji: '🥤', items: 'Tea' },
      ],
      menu: [
        { emoji: '🥞', name: 'Idli + Sambar', slot: 'breakfast', price: '₹30' },
        { emoji: '🍛', name: 'Chicken Biryani', slot: 'lunch', price: '₹80' },
        { emoji: '🍗', name: 'Mutton Curry', slot: 'dinner', price: '₹90' },
      ],
      reviews: [
        { name: 'Rahul', rating: 4, text: 'Mess optional hone se aazad rahna possible. Non-veg available.', ago: '8 months ago' },
      ],
      feats: ['Verified', 'Mess optional', 'Non-veg', 'Pay per meal'],
      owner: 'Ramesh Kumar', phone: '9812000001',
    },
    {
      name: 'Mukhani Girls PG', slug: 'mukhani-girls-pg',
      gender: 'girls', type: 'PG', verified: true, availability: 'available',
      cover: 'linear-gradient(135deg,#ffe3b8,#f0b85e)',
      price: 5200, deposit: 4000, notice: 30, food: 'Included', foodPrice: 0, foodRate: 4.7,
      foodline: 'Kumaoni home food · 3 meals · veg',
      distanceKm: 0.9, distance: '0.9 km · MBGPG', eta: '9 min walk', cluster: 'Haldwani',
      tags: ['Girls', 'Single rooms', 'Wi-Fi', 'Kumaoni food'],
      sharing: ['Single'],
      amenities: ['Wi-Fi', 'Power Backup', '24×7 Security', 'Geyser'],
      meals: [
        { time: '7–9 AM', emoji: '🍳', items: 'Poha, milk' },
        { time: '1–2 PM', emoji: '🍛', items: 'Bhatt ki churkani' },
        { time: '8–9 PM', emoji: '🍲', items: 'Dal, sabji, roti' },
        { time: 'Evening', emoji: '🥤', items: 'Khatta' },
      ],
      menu: [
        { emoji: '🍚', name: 'Bhatt Ki Churkani', slot: 'lunch', price: 'Included' },
        { emoji: '🥘', name: 'Khadi + Roti', slot: 'dinner', price: 'Included' },
        { emoji: '🫓', name: 'Ghee Roti', slot: 'lunch', price: 'Included' },
      ],
      reviews: [
        { name: 'Priyanka', rating: 5, text: 'Kumaoni food ghar wale jaisa. Single room badhiya.', ago: '2 months ago' },
      ],
      feats: ['Verified', 'Kumaoni home food', 'Single rooms', 'Direct owner'],
      owner: 'Saroj Devi', phone: '9412000002',
    },
    {
      name: 'Coaching Hub Boys PG', slug: 'coaching-hub-boys-pg',
      gender: 'boys', type: 'PG', verified: true, availability: 'available',
      cover: 'linear-gradient(135deg,#d7e6c4,#8fbf7a)',
      price: 5000, deposit: 4000, notice: 15, food: 'Included', foodPrice: 0, foodRate: 4.5,
      foodline: 'Mess · 3 meals · veg + non-veg',
      distanceKm: 0.5, distance: '0.5 km · Coaching', eta: '4 min walk', cluster: 'Haldwani',
      tags: ['Boys', 'Triple sharing', 'Wi-Fi', 'Near coaching'],
      sharing: ['Triple'],
      amenities: ['Wi-Fi', 'Power Backup', 'Parking', 'Fan'],
      meals: [
        { time: '6:30–8 AM', emoji: '🍳', items: 'Paratha' },
        { time: '12:30–1:30 PM', emoji: '🍛', items: 'Lunch' },
        { time: '7:30–8:30 PM', emoji: '🍲', items: 'Dinner' },
        { time: 'Evening', emoji: '🥤', items: 'Chai' },
      ],
      menu: [
        { emoji: '🫓', name: 'Paratha + Achar', slot: 'breakfast', price: 'Included' },
        { emoji: '🍛', name: 'Veg Thali', slot: 'lunch', price: 'Included' },
        { emoji: '🍗', name: 'Chicken Curry', slot: 'dinner', price: 'Included' },
      ],
      reviews: [
        { name: 'Vikas', rating: 4, text: 'Coaching ke paas hone se commute kam. Mess theek hai.', ago: '5 months ago' },
      ],
      feats: ['Verified', 'Near coaching', 'Mess included', 'Direct owner'],
      owner: 'Devendra', phone: '9812000003',
    },
    {
      name: 'Annapurna Girls PG', slug: 'annapurna-girls-pg',
      gender: 'girls', type: 'PG', verified: true, availability: 'available',
      cover: 'linear-gradient(135deg,#f6d3b8,#e8a87c)',
      price: 6000, deposit: 5000, notice: 30, food: 'Included', foodPrice: 0, foodRate: 4.9,
      foodline: 'Pure veg home food · 3 meals',
      distanceKm: 0.6, distance: '0.6 km · MBGPG', eta: '6 min walk', cluster: 'Haldwani',
      tags: ['Girls', 'Single · Double', 'Wi-Fi', 'Pure veg'],
      sharing: ['Single', 'Double'],
      amenities: ['Wi-Fi', 'Power Backup', '24×7 Security', 'Geyser', 'Tv'],
      meals: [
        { time: '7–9 AM', emoji: '🍳', items: 'Sabudana, poha' },
        { time: '1–2 PM', emoji: '🍛', items: 'Sabji thali' },
        { time: '8–9 PM', emoji: '🍲', items: 'Light dinner' },
        { time: 'Evening', emoji: '🥤', items: 'Tea, snacks' },
      ],
      menu: [
        { emoji: '🍲', name: 'Sabudana Khichdi', slot: 'breakfast', price: 'Included' },
        { emoji: '🍛', name: 'Rice + Dal + Sabji', slot: 'lunch', price: 'Included' },
        { emoji: '🥘', name: 'Palak Paneer', slot: 'dinner', price: 'Included' },
      ],
      reviews: [
        { name: 'Divya', rating: 5, text: 'Pure veg, fresh food. Food rating highest mera.', ago: '1 month ago' },
      ],
      feats: ['Verified', 'Pure veg', 'Home food', 'Direct owner'],
      owner: 'Anita Sharma', phone: '9812000004',
    },
  ]);

  }); // end runWithTenant

  // ── Give the demo a realistic creation history ─────────────────────────────
  // Everything above is created "now", which makes activity sparklines a single
  // spike. Spread each collection's createdAt across the last 8 weeks with a
  // gentle upward drift so trends read as real. Raw updates bypass Mongoose's
  // timestamp protection. Deterministic (index-based) — no randomness.
  const DAY = 86400000;
  const historyNow = new Date();
  const spreadHistory = async (Model, weightFn = (f) => 0.35 + 0.65 * f) => {
    // Raw collection reads/writes bypass both tenant (ALS) scoping — we're
    // outside runWithTenant here — and Mongoose's createdAt immutability.
    const docs = await Model.collection.find({}, { projection: { _id: 1 } }).toArray();
    const n = docs.length;
    if (!n) return;
    for (let i = 0; i < n; i++) {
      const frac = n === 1 ? 1 : i / (n - 1);          // 0 (oldest) → 1 (newest)
      const daysAgo = Math.round((1 - weightFn(frac)) * 56); // recent-weighted
      const when = new Date(historyNow.getTime() - daysAgo * DAY);
      await Model.collection.updateOne({ _id: docs[i]._id }, { $set: { createdAt: when } });
    }
  };
  // Bias each series a little differently so the four sparklines don't march in lockstep.
  await spreadHistory(User, (f) => 0.15 + 0.85 * f);       // move-ins ramp up
  await spreadHistory(Rent, (f) => f);                      // rents accumulate steadily
  await spreadHistory(Complaint, (f) => 0.3 + 0.7 * f * f); // complaints cluster recent
  await spreadHistory(Visitor, (f) => Math.abs(Math.sin(f * 3.14)) * 0.6 + 0.3); // visitors wave

  console.log('🌱 Seed complete:');
  console.log('   owner@kirayanama.in / Admin@123');
  console.log('   tenant@kirayanama.in / Tenant@123');
  console.log('   staff@kirayanama.in / Staff@123');

  if (exitAfter) {
    await mongoose.disconnect();
    process.exit(0);
  }
}

/**
 * Wipe ONLY the demo PG (every document carrying its orgId + the org itself)
 * and seed it fresh. Real PGs on the same database are never touched.
 */
export async function resetDemoOrg() {
  // Delete every org the seed creates (demo + multi-business second org) so
  // a re-seed never hits a duplicate-slug error. Each org's scoped docs go first.
  const orgs = await Organization.find({ slug: { $in: ['shivalik-girls-pg', 'annapurna-girls-pg'] } });
  for (const org of orgs) {
    for (const model of Object.values(mongoose.models)) {
      if (model.modelName === 'Organization' || !model.schema.path('orgId')) continue;
      await model.deleteMany({ orgId: org._id }).setOptions({ skipTenant: true });
    }
    await Organization.deleteOne({ _id: org._id });
  }
  await runSeed({ exitAfter: false });
}

// Standalone execution
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  runSeed({ exitAfter: true }).catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
