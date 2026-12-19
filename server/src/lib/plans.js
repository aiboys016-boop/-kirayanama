/**
 * SaaS plan catalog — the single source of truth for pricing and limits.
 * Prices are INR. One-time setup (rooms + tenants entered for you): ₹999.
 * Prices are INR. `null` limit = unlimited. The FE fetches this via
 * GET /api/billing/plans — never hardcode plan data client-side.
 */
export const TRIAL_DAYS = 30; // first month free
export const TRIAL_PLAN = 'pro';
export const GRACE_DAYS = 3; // post-expiry grace before writes are blocked

export const PLANS = [
  {
    id: 'starter',
    name: 'Chhota PG',
    tagline: 'Up to 30 beds',
    priceMonthly: 299,
    priceYearly: 2999, // ~2 months free
    limits: { rooms: 15, residents: 30, staff: 3 },
    features: [
      'Aaj screen — daily work in one place',
      'Direct UPI pay link + UTR confirm (0% fee)',
      'WhatsApp rent reminders & receipts',
      'Beds, tenants, expenses, Hindi / English',
    ],
  },
  {
    id: 'pro',
    name: 'Bada PG',
    tagline: 'Up to 80 beds',
    popular: true,
    priceMonthly: 499,
    priceYearly: 4999,
    limits: { rooms: 40, residents: 80, staff: 10 },
    features: [
      'Everything in Chhota PG',
      'WhatsApp + SMS reminders',
      'Maintenance, assets & inspections',
      'Staff attendance, payroll & access control',
      'Agreements with e-sign',
      'Reports & P&L',
    ],
  },
  {
    id: 'business',
    name: 'PG Group',
    tagline: 'Many PGs / hostels',
    priceMonthly: 999,
    priceYearly: 9999,
    limits: { rooms: null, residents: null, staff: null },
    features: [
      'Everything in Bada PG',
      'Unlimited rooms, residents & staff',
      'Approvals workflow & recycle bin',
      'Priority support',
    ],
  },
];

export const getPlan = (id) => PLANS.find((p) => p.id === id) || PLANS.find((p) => p.id === TRIAL_PLAN);

export const planPrice = (plan, cycle) => (cycle === 'yearly' ? plan.priceYearly : plan.priceMonthly);
