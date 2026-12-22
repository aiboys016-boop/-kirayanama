import assert from 'node:assert/strict';
import { joiningRentTerms, joiningPeriodLabel } from '../../src/lib/joiningRent.js';

/** Explicitly reviewed, UNPAID first-invoice correction, not a general migration.
 * Both configuration and invoice updates commit together. Paid/part-paid bills,
 * existing receipts, claims, changed amounts and later bills stop the operation.
 */
export async function transitionJoiningRent({ client, db, orgId, rentId, name, apply = false, expectedExtras = { electricityCharge: 0, lateFee: 0, discount: 0 } }) {
  const session = client.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const opts = { session };
      const settings = await db.collection('settings').findOne({ orgId, key: 'app', 'business.name': name }, opts);
      assert(settings, 'Target PG settings no longer match');
      const bill = await db.collection('rents').findOne({ _id: rentId, orgId }, opts);
      assert(bill, 'Target bill not found in this PG');
      const tenant = await db.collection('users').findOne({ _id: bill.tenantId, orgId, role: 'tenant' }, opts);
      assert(tenant?.isActive && tenant.tenantProfile?.status === 'active', 'Resident is no longer active');
      assert.equal(tenant.tenantProfile.rentAmount, 4000, 'Monthly rent changed — review again');
      assert(!tenant.tenantProfile.cycleMonths || tenant.tenantProfile.cycleMonths === 1, 'Resident cycle override changed');
      assert.equal(bill.month, 12, 'Expected the reviewed December invoice');
      assert.equal(bill.year, 2026, 'Expected the reviewed 2026 invoice');
      assert.equal(bill.status, 'pending', 'Only the reviewed pending invoice can be corrected');
      assert.equal(bill.amountPaid || 0, 0, 'Never change a paid or part-paid invoice');
      assert.equal((bill.payments || []).length, 0, 'Never change an invoice with recorded payments');
      assert(!bill.receiptUrl && !bill.paidAt && !bill.transactionId, 'Invoice already has payment/receipt history');
      assert(!bill.claim?.status || bill.claim.status === 'none', 'A payment claim must be reviewed first');
      assert.equal(bill.rentAmount, 1290, 'Legacy rent amount changed — review again');
      for (const key of ['electricityCharge', 'lateFee', 'discount']) {
        assert(Number.isFinite(expectedExtras[key]) && expectedExtras[key] >= 0, 'Invalid expected additions');
        assert.equal(bill[key] || 0, expectedExtras[key], 'Additional charges changed — review again');
      }
      const additions = expectedExtras.electricityCharge + expectedExtras.lateFee - expectedExtras.discount;
      assert.equal(bill.totalAmount, Math.max(0, 1290 + additions), 'Legacy total changed — review again');
      assert.equal(await db.collection('payments').countDocuments({ rentId }, opts), 0, 'A payment record exists');
      assert.equal(await db.collection('rents').countDocuments({ orgId, tenantId: bill.tenantId, $or: [{ year: { $gt: 2026 } }, { year: 2026, month: { $gt: 12 } }] }, opts), 0, 'A future invoice exists — review overlap first');
      const rules = { billingBasis: 'joining_date', cycleMonths: 1, prorateFirstMonth: false };
      const terms = joiningRentTerms(tenant.tenantProfile, rules, 12, 2026);
      assert.equal(joiningPeriodLabel(terms), '22 Dec 2026 – 22 Jan 2027', 'Joining date changed — review again');
      const patch = {
        billingBasis: terms.billingBasis, periodStart: terms.periodStart, periodEnd: terms.periodEnd,
        periodMonths: 1, rentAmount: 4000, totalAmount: Math.max(0, 4000 + additions),
        note: /^Joined .*of .*days/.test(bill.note || '') ? '' : (bill.note || ''),
      };
      // Keep this existing invoice's promised due date/grace; do not shorten it.
      // New invoices use the anniversary due date through normal billing code.
      if (apply) {
        const setRules = Object.fromEntries(Object.entries(rules).map(([k,v]) => [`rent.${k}`, v]));
        const settingWrite = await db.collection('settings').updateOne({ _id: settings._id, orgId }, { $set: setRules }, opts);
        assert.equal(settingWrite.matchedCount, 1);
        const invoiceWrite = await db.collection('rents').updateOne({ _id: rentId, orgId, status: 'pending', amountPaid: bill.amountPaid ?? 0, rentAmount: 1290, totalAmount: bill.totalAmount }, { $set: patch, $inc: { __v: 1 } }, opts);
        assert.equal(invoiceWrite.modifiedCount, 1, 'Invoice changed concurrently');
      }
      result = {
        mode: apply ? 'applied' : 'dry-run', pg: name, resident: tenant.name,
        currentBill: { rentBefore: 1290, rentAfter: 4000, totalBefore: bill.totalAmount, totalAfter: patch.totalAmount, additionsPreserved: expectedExtras, period: joiningPeriodLabel(terms), dueDateUnchanged: bill.dueDate },
        nextRent: { date: terms.periodEnd, amount: 4000, period: '22 Jan 2027 – 22 Feb 2027' },
        newRules: rules,
        documentsUpdated: apply ? ['this PG settings', 'this unpaid invoice'] : [],
        deletionOperations: 0, paymentWrites: 0, receiptWrites: 0, tenantWrites: 0,
      };
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, readPreference: 'primary' });
    return result;
  } finally {
    await session.endSession();
  }
}
