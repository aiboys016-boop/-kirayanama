/**
 * Kirayanama — "Aaj" (Today) screen for the owner.
 * One call returns the owner's to-do list + 4 headline numbers, so the home
 * screen is a list of jobs ("confirm 2 payments", "remind 5 tenants") instead
 * of a wall of charts.
 */
import Rent, { periodLabel, rentBalance } from '../models/Rent.js';
import User from '../models/User.js';
import Room from '../models/Room.js';
import Complaint from '../models/Complaint.js';
import Expense from '../models/Expense.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import { getSettings } from '../services/settings.service.js';
import Organization from '../models/Organization.js';
import Lead from '../models/Lead.js';
import { joiningRentTerms, joiningDay } from '../lib/joiningRent.js';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export const today = asyncHandler(async (req, res) => {
  const now = new Date();
  const settings = await getSettings();
  const joiningBased = settings.rent?.billingBasis === 'joining_date';
  const indiaToday = joiningDay(now);
  const month = joiningBased ? indiaToday.month : now.getMonth() + 1;
  const year = joiningBased ? indiaToday.year : now.getFullYear();
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 1);

  // Keep overdue flags fresh (same rule as the rent list).
  await Rent.updateMany({ status: 'pending', dueDate: { $lt: now } }, { $set: { status: 'overdue' } });

  const [tenants, rooms, monthRents, claims, dues, openComplaints, expenses, enquiries] = await Promise.all([
    User.find({ role: 'tenant', isActive: true, 'tenantProfile.status': 'active' })
      .select('name phone tenantProfile.roomId tenantProfile.moveOutDate tenantProfile.notice tenantProfile.policeVerification tenantProfile.joiningDate tenantProfile.cycleMonths')
      .populate('tenantProfile.roomId', 'roomNumber'),
    Room.find({}).select('roomNumber floor capacity currentOccupancy status rentAmount'),
    Rent.find({ month, year }).select('tenantId status totalAmount amountPaid'),
    Rent.find({ 'claim.status': 'claimed', status: { $ne: 'paid' } })
      .populate('tenantId', 'name phone tenantProfile.rentAmount').populate('roomId', 'roomNumber').sort({ 'claim.at': -1 }),
    Rent.find({ status: { $in: ['pending', 'overdue'] }, 'claim.status': { $ne: 'claimed' } })
      .populate('tenantId', 'name phone tenantProfile.rentAmount').populate('roomId', 'roomNumber').sort({ dueDate: 1 }).limit(50),
    Complaint.find({ status: { $in: ['pending', 'assigned', 'in_progress'] } })
      .select('title priority status createdAt').sort({ createdAt: -1 }).limit(20),
    Expense.find({ date: { $gte: monthStart, $lt: monthEnd } }).select('amount'),
    Lead.find({ stage: 'new' }).select('name phone budget note createdAt').sort({ createdAt: -1 }).limit(20),
  ]);

  const withRoom = tenants.filter((t) => t.tenantProfile?.roomId);
  const billed = new Set(monthRents.map((r) => String(r.tenantId)));
  // 3 / 6 / 12-month bills made earlier still cover this month.
  const target = year * 12 + (month - 1);
  const longBills = await Rent.find({ periodMonths: { $gt: 1 }, year: { $gte: year - 1 } }).select('tenantId month year periodMonths');
  for (const r of longBills) {
    const start = r.year * 12 + (r.month - 1);
    if (target >= start && target < start + r.periodMonths) billed.add(String(r.tenantId));
  }
  const notBilled = withRoom.filter((t) => {
    if (billed.has(String(t._id))) return false;
    if (joiningBased) {
      if (!joiningDay(t.tenantProfile?.joiningDate)) return false;
      const terms = joiningRentTerms(t.tenantProfile, settings.rent, month, year);
      return terms && terms.periodStart <= now;
    }
    return true;
  });

  const sellable = rooms.filter((r) => r.status !== 'maintenance');
  const totalBeds = sellable.reduce((s, r) => s + (r.capacity || 0), 0);
  const filledBeds = sellable.reduce((s, r) => s + Math.min(r.capacity || 0, r.currentOccupancy || 0), 0);
  const freeRooms = sellable
    .filter((r) => (r.currentOccupancy || 0) < (r.capacity || 0))
    .map((r) => ({ room: r.roomNumber, floor: r.floor, free: r.capacity - (r.currentOccupancy || 0), rent: r.rentAmount }));

  // Part payments count as collected; only the remaining balance is pending.
  const collected = monthRents.reduce((s, r) => s + (r.status === 'paid' ? (r.totalAmount || 0) : (r.amountPaid || 0)), 0);
  const pendingAmt = monthRents.filter((r) => r.status !== 'paid').reduce((s, r) => s + rentBalance(r), 0);
  const spent = expenses.reduce((s, e) => s + (e.amount || 0), 0);

  const in15 = new Date(now.getTime() + 15 * 86400000);
  const leaving = withRoom
    .filter((t) => t.tenantProfile?.moveOutDate && (t.tenantProfile.notice?.givenAt || new Date(t.tenantProfile.moveOutDate) <= in15))
    .map((t) => ({
      id: t._id, name: t.name, room: t.tenantProfile.roomId?.roomNumber, date: t.tenantProfile.moveOutDate,
      noticeAt: t.tenantProfile.notice?.givenAt || null, noticeBy: t.tenantProfile.notice?.by || null,
    }))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  const noPolice = withRoom.filter((t) => t.tenantProfile?.policeVerification !== 'verified')
    .map((t) => ({ id: t._id, name: t.name, room: t.tenantProfile.roomId?.roomNumber, status: t.tenantProfile.policeVerification }));

  const rentRow = (r) => ({
    id: r._id, name: r.tenantId?.name || '—', phone: r.tenantId?.phone || '', room: r.roomId?.roomNumber || null,
    amount: r.claim?.status === 'claimed' && r.claim.amount ? r.claim.amount : rentBalance(r),
    total: r.totalAmount, paid: r.amountPaid || 0,
    status: r.status, dueDate: r.dueDate, period: periodLabel(r),
    utr: r.claim?.utr || null, claimedAt: r.claim?.at || null,
    // Why a bill differs from the monthly rent (e.g. "Joined 22 Dec — 10 of 31 days")
    note: r.note || '', monthly: r.tenantId?.tenantProfile?.rentAmount || null,
  });

  const org = req.user.orgId ? await Organization.findById(req.user.orgId).select('slug name') : null;

  res.json({
    success: true,
    data: {
      pg: { name: settings.business?.name || org?.name || 'My PG', slug: org?.slug || null, upiSet: !!settings.payments?.upiVpa },
      owner: req.user.name,
      date: now,
      monthLabel: `${MONTHS[month - 1]} ${year}`,
      // owner, or a manager/warden (who may not be allowed to see money)
      access: { manager: !!req.user.managerProfile, canSeeMoney: !req.user.managerProfile || !!req.user.managerProfile.canSeeMoney },
      kpis: {
        totalBeds, filledBeds, freeBeds: Math.max(0, totalBeds - filledBeds),
        occupancyPct: totalBeds ? Math.round((filledBeds / totalBeds) * 100) : 0,
        ...(req.user.managerProfile && !req.user.managerProfile.canSeeMoney
          ? { collected: null, pending: null, spent: null, profit: null }
          : { collected, pending: pendingAmt, spent, profit: collected - spent }),
        tenants: withRoom.length,
      },
      tasks: {
        generateRent: { count: notBilled.length, month, year },
        claims: claims.map(rentRow),
        dues: dues.map(rentRow),
        leaving,
        noPolice,
        complaints: openComplaints.map((c) => ({ id: c._id, title: c.title, priority: c.priority, status: c.status, at: c.createdAt })),
        freeRooms,
        enquiries: enquiries.map((l) => ({ id: l._id, name: l.name, phone: l.phone, budget: l.budget || null, note: l.note || '', at: l.createdAt })),
      },
      // First-time setup checklist (hidden on the client once everything is done).
      setup: {
        upi: !!settings.payments?.upiVpa,
        rooms: rooms.length > 0,
        tenants: withRoom.length > 0,
        rent: monthRents.length > 0,
      },
    },
  });
});
