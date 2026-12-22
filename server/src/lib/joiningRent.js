/** Indian PG billing: anchor to the original joining day, never drift after February.
 * Periods are half-open [start, end): renewal belongs to the next period.
 */
const ZONE = 'Asia/Kolkata';
const parts = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, year: 'numeric', month: 'numeric', day: 'numeric' });
export function joiningDay(value) {
  const d = new Date(value);
  if (!value || !Number.isFinite(d.getTime())) return null;
  const p = Object.fromEntries(parts.formatToParts(d).map((x) => [x.type, Number(x.value)]));
  return { year: p.year, month: p.month, day: p.day };
}
function anchor(year, monthIndex, day) {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const y = first.getUTCFullYear(), m = first.getUTCMonth();
  const clamped = Math.min(day, new Date(Date.UTC(y, m + 1, 0)).getUTCDate());
  // Midnight IST represented as a UTC instant, independent of Render's timezone.
  return new Date(Date.UTC(y, m, clamped) - 330 * 60000);
}
export function joiningRentTerms(profile, rentSettings, month, year) {
  const joined = joiningDay(profile?.joiningDate);
  if (!joined) throw new Error('Set the resident joining date before generating joining-date rent');
  const offset = (year - joined.year) * 12 + month - joined.month;
  if (offset < 0) return null;
  const cycle = Number(profile?.cycleMonths) || Number(rentSettings?.cycleMonths) || 1;
  const startOffset = Math.floor(offset / cycle) * cycle;
  const periodStart = anchor(joined.year, joined.month - 1 + startOffset, joined.day);
  const periodEnd = anchor(joined.year, joined.month - 1 + startOffset + cycle, joined.day);
  const start = joiningDay(periodStart);
  return {
    billingBasis: 'joining_date', periodStart, periodEnd,
    month: start.month, year: start.year, periodMonths: cycle,
    rentAmount: (Number(profile?.rentAmount) || 0) * cycle,
    // Rent is due on the period's first date; the whole due date is allowed.
    dueDate: new Date(periodStart.getTime() + 86400000 - 1),
    note: '',
  };
}
export function joiningPeriodLabel(r) {
  if (r.billingBasis !== 'joining_date' || !r.periodStart || !r.periodEnd) return null;
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, day: 'numeric', month: 'short', year: 'numeric' });
  return `${fmt.format(new Date(r.periodStart))} – ${fmt.format(new Date(r.periodEnd))}`;
}

/** A forecast only, not an invoice or an instruction to collect old shortfalls. */
export function nextJoiningRent(profile, settings, latestBill, now = new Date()) {
  if (profile?.status && profile.status !== 'active') return null;
  if (settings?.billingBasis !== 'joining_date' || !joiningDay(profile?.joiningDate)) return null;
  let date;
  if (latestBill?.billingBasis === 'joining_date' && latestBill.periodEnd) date = joiningDay(latestBill.periodEnd);
  else if (latestBill) {
    const end = new Date(Date.UTC(latestBill.year, latestBill.month - 1 + (latestBill.periodMonths || 1), 1));
    date = { month: end.getUTCMonth() + 1, year: end.getUTCFullYear() };
  } else {
    date = joiningDay(now);
    const joined = joiningDay(profile.joiningDate);
    if (date.year * 12 + date.month < joined.year * 12 + joined.month) date = joined;
  }
  const terms = joiningRentTerms(profile, settings, date.month, date.year);
  return terms ? { date: terms.periodStart, amount: terms.rentAmount, period: joiningPeriodLabel(terms) } : null;
}
