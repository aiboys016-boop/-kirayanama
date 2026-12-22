import Settings from '../models/Settings.js';
import Organization from '../models/Organization.js';
import { getTenantId } from '../lib/tenantContext.js';

/**
 * Fetch the singleton settings doc, creating it (seeded from env defaults) on
 * first access so the app always has config to read. Other modules import this.
 */
export async function getSettings() {
  let s = await Settings.findOne({ key: 'app' });
  if (!s) {
    // Each PG gets its own settings, starting from its own name/phone (not the platform brand).
    const orgId = getTenantId();
    const org = orgId ? await Organization.findById(orgId).lean() : null;
    try {
      s = await Settings.create({
        key: 'app',
        business: {
          name: org?.name || process.env.BUSINESS_NAME || 'Kirayanama',
          phone: org?.phone || '',
          address: org?.address || process.env.BUSINESS_ADDRESS || '',
          gstin: process.env.BUSINESS_GSTIN || '',
        },
        payments: {
          upiVpa: process.env.UPI_VPA || '',
          upiPayeeName: process.env.UPI_PAYEE_NAME || '',
        },
      });
    } catch (err) {
      // Two first-time requests for the same PG raced to create it (unique
      // orgId+key) — the other one won, so just read the doc it created.
      if (err?.code !== 11000) throw err;
      s = await Settings.findOne({ key: 'app' });
      if (!s) throw err;
    }
  }
  return s;
}
