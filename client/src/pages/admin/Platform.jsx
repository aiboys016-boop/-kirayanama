/**
 * Kirayanama — Platform console (for the seller, not for PG owners).
 * Every PG that signed up: plan, trial / expiry, size, activity.
 * After an owner pays by UPI → "Activate" the plan here. Visible only to
 * emails listed in the server's PLATFORM_ADMIN_EMAILS.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Building2, IndianRupee, Hourglass, AlertTriangle, Users, Search, MessageCircle, KeyRound } from 'lucide-react';
import { api, errMsg } from '../../api/client';
import { Card, Modal, Field, Select, Input, Button, PageHeader, Skeleton, inr, fmtDate } from '../../components/ui';

const STATE = {
  active: ['Paying', 'bg-emerald-50 text-emerald-700 ring-emerald-200'],
  trialing: ['Free trial', 'bg-brand-50 text-brand-700 ring-brand-200'],
  expired: ['Expired', 'bg-orange-50 text-orange-700 ring-orange-200'],
  suspended: ['Suspended', 'bg-slate-100 text-slate-600 ring-slate-200'],
};
const wa = (p) => { const d = String(p || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? `https://wa.me/91${d}` : null; };

export default function Platform() {
  const [d, setD] = useState(null);
  const [q, setQ] = useState('');
  const [f, setF] = useState('all');
  const [act, setAct] = useState(null); // org being activated
  const [form, setForm] = useState({ planId: 'starter', months: 1 });
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState(null);

  const load = useCallback(async () => {
    try { const { data } = await api.get('/platform/orgs'); setD(data.data); }
    catch (e) { toast.error(errMsg(e)); setD({ orgs: [], totals: {}, plans: [] }); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => (d?.orgs || []).filter((o) =>
    (f === 'all' || o.state === f) &&
    (!q || `${o.name} ${o.owner?.name} ${o.owner?.phone} ${o.owner?.email}`.toLowerCase().includes(q.toLowerCase()))), [d, q, f]);

  const activate = async () => {
    setBusy(true);
    try {
      await api.put(`/platform/orgs/${act.id}/plan`, { planId: form.planId, months: Number(form.months) });
      toast.success(`${act.name}: plan active`); setAct(null); load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const trial = async (o) => {
    try { await api.put(`/platform/orgs/${o.id}/trial`, { days: 7 }); toast.success('Trial +7 days'); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const suspend = async (o) => {
    try { await api.put(`/platform/orgs/${o.id}/active`, { active: o.state === 'suspended' }); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const resetPw = async (o) => {
    if (!window.confirm(`Reset password for ${o.owner?.name || o.name}?`)) return;
    try { const { data } = await api.post(`/platform/orgs/${o.id}/reset-owner-password`); setPw({ ...data.data, pg: o.name }); }
    catch (e) { toast.error(errMsg(e)); }
  };

  if (!d) return <div className="space-y-3"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-28" /><Skeleton className="h-64" /></div>;
  const t = d.totals || {};
  const plan = d.plans.find((p) => p.id === form.planId);
  const amount = plan ? (Number(form.months) >= 12 ? plan.priceYearly * Math.floor(form.months / 12) : plan.priceMonthly * form.months) : 0;

  return (
    <div className="space-y-5">
      <PageHeader title="Platform — all PGs" subtitle="Kirayanama seller console · activate plans after UPI payment" />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          [Building2, 'PGs signed up', t.pgs],
          [IndianRupee, 'Monthly revenue', inr(t.mrr || 0)],
          [Users, 'Paying PGs', t.paying],
          [Hourglass, 'On free trial', t.trial],
          [AlertTriangle, 'Expired', t.expired],
        ].map(([Icon, label, v]) => (
          <Card key={label} className="p-4">
            <div className="flex items-center gap-2 text-[12.5px] text-slate-500"><Icon className="h-4 w-4" />{label}</div>
            <p className="mt-1.5 text-2xl font-bold tabular text-slate-900 dark:text-white">{v ?? 0}</p>
          </Card>
        ))}
      </div>

      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search PG, owner, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select value={f} onChange={(e) => setF(e.target.value)} className="sm:w-48">
            <option value="all">All</option><option value="trialing">Free trial</option><option value="active">Paying</option>
            <option value="expired">Expired</option><option value="suspended">Suspended</option>
          </Select>
        </div>
      </Card>

      <div className="space-y-3">
        {rows.map((o) => {
          const [label, cls] = STATE[o.state] || STATE.expired;
          return (
            <Card key={o.id} className="p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-semibold text-slate-900 dark:text-white">{o.name}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${cls}`}>{label}</span>
                    <span className="text-[12px] text-slate-500">{o.plan}</span>
                    {o.demo && <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">DEMO</span>}{o.own && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">YOURS</span>}
                  </div>
                  <p className="mt-0.5 text-[13px] text-slate-500">
                    {o.owner?.name || '—'} · {o.owner?.phone || o.owner?.email || '—'} · joined {fmtDate(o.createdAt)}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-slate-500 tabular">
                    {o.rooms} rooms · {o.beds} beds · {o.tenants} tenants · {o.rentsPaid30d} rents paid (30d)
                    {o.until && <> · {o.state === 'trialing' ? 'trial till' : 'paid till'} <b className={o.daysLeft !== null && o.daysLeft <= 3 ? 'text-orange-700' : 'text-slate-700 dark:text-slate-300'}>{fmtDate(o.until)}</b>{o.daysLeft !== null && ` (${o.daysLeft}d)`}</>}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  <Button size="sm" onClick={() => { setAct(o); setForm({ planId: o.planId && o.planId !== 'pro' ? o.planId : (o.beds > 30 ? 'pro' : 'starter'), months: 1 }); }}>Activate plan</Button>
                  <Button size="sm" variant="secondary" onClick={() => trial(o)}>Trial +7d</Button>
                  {wa(o.owner?.phone) && <a href={wa(o.owner.phone)} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white"><MessageCircle className="h-4 w-4" />WhatsApp</a>}
                  <Button size="sm" variant="ghost" onClick={() => resetPw(o)}><KeyRound className="h-4 w-4" />Password</Button>
                  <Button size="sm" variant="ghost" onClick={() => suspend(o)}>{o.state === 'suspended' ? 'Restore' : 'Suspend'}</Button>
                </div>
              </div>
            </Card>
          );
        })}
        {!rows.length && <Card className="p-8 text-center text-sm text-slate-500">No PGs here yet.</Card>}
      </div>

      <Modal open={!!act} onClose={() => setAct(null)} title={`Activate — ${act?.name || ''}`}>
        {act && (
          <div className="space-y-4">
            <Field label="Plan">
              <Select value={form.planId} onChange={(e) => setForm((x) => ({ ...x, planId: e.target.value }))}>
                {d.plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {inr(p.priceMonthly)}/mo · {inr(p.priceYearly)}/yr</option>)}
              </Select>
            </Field>
            <Field label="Paid for">
              <Select value={form.months} onChange={(e) => setForm((x) => ({ ...x, months: Number(e.target.value) }))}>
                {[1, 2, 3, 6, 12, 24].map((m) => <option key={m} value={m}>{m >= 12 ? `${m / 12} year` : `${m} month${m > 1 ? 's' : ''}`}</option>)}
              </Select>
            </Field>
            <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">Expected payment: <b>{inr(amount)}</b>. Check your UPI app first, then activate. Time is added on top of any remaining paid period.</p>
            <Button className="w-full" loading={busy} onClick={activate}>Activate</Button>
          </div>
        )}
      </Modal>

      <Modal open={!!pw} onClose={() => setPw(null)} title="New owner password">
        {pw && (
          <div className="space-y-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-4 font-mono dark:bg-white/5">Login: <b>{pw.phone || pw.email}</b><br />Password: <b>{pw.password}</b></div>
            {wa(pw.phone) && <a className="flex h-11 items-center justify-center rounded-xl bg-emerald-600 font-semibold text-white" target="_blank" rel="noreferrer"
              href={`${wa(pw.phone)}?text=${encodeURIComponent(`Namaste 🙏 ${pw.pg} ka Kirayanama login:\n${window.location.origin}/login\nLogin: ${pw.phone || pw.email}\nPassword: ${pw.password}`)}`}>Send on WhatsApp</a>}
          </div>
        )}
      </Modal>
    </div>
  );
}
