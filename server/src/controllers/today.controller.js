/**
 * Kirayanama — "Aaj" (Today) screen for the owner.
 * One call returns the owner's to-do list + 4 headline numbers, so the home
 * screen is a list of jobs ("confirm 2 payments", "remind 5 tenants") instead
 * of a wall of charts.
 */
import Rent from '../models/Rent.js';
import User from '../models/User.js';
import Room from '../models/Room.js';
import Complaint from '../models/Complaint.js';
import Expense from '../models/Expense.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import { getSettings } from '../services/settings.service.js';
import Organization from '../models/Organization.js';
import Lead from '../models/Lead.js';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export const today = asyncHandler(async (req, res) => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 1);

  // Keep overdue flags fresh (same rule as the rent list).
  await Rent.updateMany({ status: 'pending', dueDate: { $lt: now } }, { $set: { status: 'overdue' } });

  const [tenants, rooms, monthRents, claims, dues, openComplaints, expenses, enquiries] = await Promise.all([
    User.find({ role: 'tenant', isActive: true, 'tenantProfile.status': 'active' })
      .select('name phone tenantProfile.roomId tenantProfile.moveOutDate tenantProfile.policeVerification tenantProfile.joiningDate')
      .populate('tenantProfile.roomId', 'roomNumber'),
    Room.find({}).select('roomNumber floor capacity currentOccupancy status rentAmount'),
    Rent.find({ month, year }).select('tenantId status totalAmount'),
    Rent.find({ 'claim.status': 'claimed', status: { $ne: 'paid' } })
      .populate('tenantId', 'name phone').populate('roomId', 'roomNumber').sort({ 'claim.at': -1 }),
    Rent.find({ status: { $in: ['pending', 'overdue'] }, 'claim.status': { $ne: 'claimed' } })
      .populate('tenantId', 'name phone').populate('roomId', 'roomNumber').sort({ dueDate: 1 }).limit(50),
    Complaint.find({ status: { $in: ['pending', 'assigned', 'in_progress'] } })
      .select('title priority status createdAt').sort({ createdAt: -1 }).limit(20),
    Expense.find({ date: { $gte: monthStart, $lt: monthEnd } }).select('amount'),
    Lead.find({ stage: 'new' }).select('name phone budget note createdAt').sort({ createdAt: -1 }).limit(20),
  ]);

  const withRoom = tenants.filter((t) => t.tenantProfile?.roomId);
  const billed = new Set(monthRents.map((r) => String(r.tenantId)));
  const notBilled = withRoom.filter((t) => !billed.has(String(t._id)));

  const sellable = rooms.filter((r) => r.status !== 'maintenance');
  const totalBeds = sellable.reduce((s, r) => s + (r.capacity || 0), 0);
  const filledBeds = sellable.reduce((s, r) => s + Math.min(r.capacity || 0, r.currentOccupancy || 0), 0);
  const freeRooms = sellable
    .filter((r) => (r.currentOccupancy || 0) < (r.capacity || 0))
    .map((r) => ({ room: r.roomNumber, floor: r.floor, free: r.capacity - (r.currentOccupancy || 0), rent: r.rentAmount }));

  const collected = monthRents.filter((r) => r.status === 'paid').reduce((s, r) => s + (r.totalAmount || 0), 0);
  const pendingAmt = monthRents.filter((r) => r.status !== 'paid').reduce((s, r) => s + (r.totalAmount || 0), 0);
  const spent = expenses.reduce((s, e) => s + (e.amount || 0), 0);

  const in15 = new Date(now.getTime() + 15 * 86400000);
  const leaving = withRoom
    .filter((t) => t.tenantProfile?.moveOutDate && new Date(t.tenantProfile.moveOutDate) <= in15)
    .map((t) => ({ id: t._id, name: t.name, room: t.tenantProfile.roomId?.roomNumber, date: t.tenantProfile.moveOutDate }));
  const noPolice = withRoom.filter((t) => t.tenantProfile?.policeVerification !== 'verified')
    .map((t) => ({ id: t._id, name: t.name, room: t.tenantProfile.roomId?.roomNumber, status: t.tenantProfile.policeVerification }));

  const rentRow = (r) => ({
    id: r._id, name: r.tenantId?.name || '—', phone: r.tenantId?.phone || '', room: r.roomId?.roomNumber || null,
    amount: r.totalAmount, status: r.status, dueDate: r.dueDate, period: `${MONTHS[r.month - 1]} ${r.year}`,
    utr: r.claim?.utr || null, claimedAt: r.claim?.at || null,
  });

  const settings = await getSettings();
  const org = req.user.orgId ? await Organization.findById(req.user.orgId).select('slug name') : null;

  res.json({
    success: true,
    data: {
      pg: { name: settings.business?.name || org?.name || 'My PG', slug: org?.slug || null, upiSet: !!settings.payments?.upiVpa },
      owner: req.user.name,
      date: now,
      monthLabel: `${MONTHS[month - 1]} ${year}`,
      kpis: {
        totalBeds, filledBeds, freeBeds: Math.max(0, totalBeds - filledBeds),
        occupancyPct: totalBeds ? Math.round((filledBeds / totalBeds) * 100) : 0,
        collected, pending: pendingAmt, spent, profit: collected - spent,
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
