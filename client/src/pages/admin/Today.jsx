/**
 * Kirayanama — "Aaj" (Today): the owner's home screen.
 * A short list of jobs instead of a wall of charts:
 *   confirm UPI payments → remind dues on WhatsApp → make bills → deposits …
 * Mobile-first: one column on phones, two on desktop.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  BadgeCheck, BedDouble, IndianRupee, Clock, MessageCircle, Banknote, FileText,
  DoorOpen, ShieldAlert, Wrench, Share2, ChevronRight, CheckCircle2, X, Send, Loader2, Hourglass,
} from 'lucide-react';
import { api, errMsg } from '../../api/client';
import { useLang } from '../../lib/i18n.jsx';

import { inr, fmtDate, Skeleton } from '../../components/ui';
import { AnimatedNumber, Stagger, StaggerItem } from '../../components/ui/motion';

const ago = (d, lang) => {
  if (!d) return '';
  const m = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (m < 60) return lang === 'hi' ? `${m} मिनट पहले` : `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return lang === 'hi' ? `${h} घंटे पहले` : `${h}h ago`;
  const dd = Math.round(h / 24);
  return lang === 'hi' ? `${dd} दिन पहले` : `${dd}d ago`;
};

const fmtInr = (n) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

function Kpi({ icon: Icon, label, value, num, format, suffix = '', pct, sub, tone = 'blue' }) {
  const tones = {
    blue: 'bg-brand-50 text-brand-600 ring-brand-100 dark:bg-white/10 dark:text-brand-300 dark:ring-white/5',
    green: 'bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-white/5',
    amber: 'bg-gold-50 text-gold-600 ring-gold-100 dark:bg-gold-500/15 dark:text-gold-400 dark:ring-white/5',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200/70 dark:bg-white/10 dark:text-slate-300 dark:ring-white/5',
  };
  const barTone = { blue: 'bg-brand-500', green: 'bg-emerald-500', amber: 'bg-gold-500', slate: 'bg-slate-400' }[tone];
  return (
    <StaggerItem
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className="group rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-card transition-shadow hover:shadow-soft dark:bg-surface dark:border-white/10"
    >
      <div className="flex items-center gap-2">
        <span className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-lg ring-1 ring-inset ${tones[tone]}`}><Icon className="h-4 w-4" /></span>
        <p className="text-[12.5px] font-medium leading-tight text-slate-500 dark:text-slate-400">{label}</p>
      </div>
      <p className="mt-2 sm:mt-2.5 text-[20px] sm:text-[26px] font-bold leading-none tracking-tight text-slate-900 tabular dark:text-white">
        {typeof num === 'number' ? <AnimatedNumber value={num} format={format} /> : value}
        {suffix && <span className="text-[15px] font-semibold text-slate-400 dark:text-slate-500">{suffix}</span>}
      </p>
      {typeof pct === 'number' && (
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
          <div className={`kt-grow h-full rounded-full ${barTone}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
        </div>
      )}
      {sub && <p className="mt-1.5 text-[11px] sm:text-xs leading-snug text-slate-500 dark:text-slate-400">{sub}</p>}
    </StaggerItem>
  );
}

/** One plain line that explains a bill that is not the normal monthly rent
 *  (first month for days stayed, a 3/6-month bill, electricity added…). */
function BillWhy({ r, L }) {
  const odd = r.monthly && r.total !== r.monthly;
  if (!r.note && !odd) return null;
  return (
    <p className="mt-1 rounded-lg bg-slate-50 px-2 py-1 text-[12px] leading-snug text-slate-600 dark:bg-white/5 dark:text-slate-300">
      {L(`Why ${inr(r.total)}?`, `${inr(r.total)} क्यों?`)}{' '}
      {r.note ? `${r.note}.` : ''}
      {r.monthly ? ` ${L('Monthly rent', 'महीने का किराया')} ${inr(r.monthly)}.` : ''}
    </p>
  );
}

function TaskCard({ icon: Icon, title, sub, count, tone = 'blue', action, children }) {
  const chip = {
    blue: 'bg-brand-50 text-brand-600 dark:bg-white/10 dark:text-brand-300',
    gold: 'bg-gold-50 text-gold-600 dark:bg-gold-500/15 dark:text-gold-400',
    red: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300',
    slate: 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  }[tone];
  const badge = {
    blue: 'bg-brand-600 text-white',
    gold: 'bg-gold-500 text-white',
    red: 'bg-orange-600 text-white',
    slate: 'bg-slate-200 text-slate-700 dark:bg-white/15 dark:text-slate-200',
    green: 'bg-emerald-600 text-white',
  }[tone];
  return (
    <StaggerItem as="section" className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card transition-shadow hover:shadow-soft dark:bg-surface dark:border-white/10">
      <header className="flex items-start gap-3 px-4 pt-4 pb-3.5 sm:px-5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${chip}`}><Icon className="h-[18px] w-[18px]" /></span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-tight text-slate-900 dark:text-white">
            {title}{typeof count === 'number' && <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular ${badge}`}>{count}</span>}
          </h2>
          {sub && <p className="mt-1 text-[13px] leading-snug text-slate-500 dark:text-slate-400">{sub}</p>}
        </div>
        {action}
      </header>
      {children && <div className="border-t border-slate-100 dark:border-white/5">{children}</div>}
    </StaggerItem>
  );
}

const rowCls = 'flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3 px-4 py-3.5 sm:px-5 border-b last:border-b-0 border-slate-100 dark:border-white/5';
const actCls = 'grid grid-cols-1 sm:grid-cols-2 gap-2 sm:flex sm:shrink-0';
const btn = 'inline-flex h-10 sm:h-9 whitespace-nowrap items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition active:scale-[0.97] disabled:opacity-50';

export default function Today() {
  const { t, lang } = useLang();
  const L = (en, hi) => (lang === 'hi' ? hi : en);
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState({});
  const [queue, setQueue] = useState(null); // index into dues while "remind all" runs
  const [receiptLinks, setReceiptLinks] = useState({});
  const [showAllFree, setShowAllFree] = useState(false);

  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/dashboard/today');
      setD(data.data);
      setFailed(false);
    } catch (e) { setFailed(true); toast.error(errMsg(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (key, fn) => {
    setBusy((b) => ({ ...b, [key]: true }));
    try { await fn(); } catch (e) {
      // 409 = already done (double tap / another device) — not a failure: just show the latest.
      if (e?.response?.status === 409) { toast(errMsg(e), { icon: 'ℹ️' }); load(); }
      else toast.error(errMsg(e));
    } finally { setBusy((b) => ({ ...b, [key]: false })); }
  };

  const confirm = (r) => run(`c${r.id}`, async () => {
    const { data } = await api.put(`/rents/${r.id}/claim/confirm`);
    toast.success(lang === 'hi' ? `${r.name} का ₹${r.amount} जमा ✓` : `₹${r.amount} from ${r.name} marked paid ✓`);
    if (data.data.whatsapp) setReceiptLinks((m) => ({ ...m, [r.id]: { url: data.data.whatsapp, name: r.name } }));
    load();
  });
  const reject = (r) => run(`r${r.id}`, async () => {
    await api.put(`/rents/${r.id}/claim/reject`, { note: 'Payment not found in UPI app' });
    toast(lang === 'hi' ? 'किरायेदार को बता दिया गया' : 'Tenant has been told', { icon: 'ℹ️' });
    load();
  });
  const remind = async (r) => {
    const { data } = await api.get(`/rents/${r.id}/pay-link`);
    if (data.data.whatsapp) window.open(data.data.whatsapp, '_blank', 'noopener');
    else toast.error(lang === 'hi' ? 'फ़ोन नंबर नहीं है' : 'No phone number on file');
  };
  const cash = (r) => run(`m${r.id}`, async () => {
    await api.put(`/rents/${r.id}/mark-paid`, { method: 'cash' });
    toast.success(lang === 'hi' ? `${r.name} — कैश जमा ✓` : `${r.name} — cash recorded ✓`);
    load();
  });
  const generate = () => run('gen', async () => {
    const { data } = await api.post('/rents/generate', { month: d.tasks.generateRent.month, year: d.tasks.generateRent.year });
    toast.success(lang === 'hi' ? `${data.data.created} बिल बन गए` : `${data.data.created} bills created`);
    load();
  });

  const pgName = d?.pg?.name;
  const freeShare = useMemo(() => {
    if (!d) return '';
    const lines = d.tasks.freeRooms.slice(0, 6).map((r) => `• Room ${r.room}: ${r.free} bed — ${inr(r.rent)}/month`);
    const link = d.pg.slug ? `${window.location.origin}/book?org=${d.pg.slug}` : '';
    const text = `🏠 ${pgName} — beds available\n${lines.join('\n')}\nVisit / enquiry: ${link}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [d, pgName]);

  if (!d && failed) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
        <p className="text-[17px] font-semibold text-slate-900 dark:text-white">{L('Could not load today’s work', 'आज का काम लोड नहीं हुआ')}</p>
        <p className="mt-1 text-sm text-slate-500">{L('Check your internet and try again.', 'इंटरनेट देखें और फिर से कोशिश करें।')}</p>
        <button onClick={() => { setFailed(false); load(); }} className="mt-5 inline-flex h-10 items-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700">{L('Try again', 'फिर से कोशिश करें')}</button>
      </div>
    );
  }
  if (!d) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Skeleton className="h-16 w-2/3" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
        <Skeleton className="h-48" /><Skeleton className="h-48" />
      </div>
    );
  }

  const k = d.kpis;
  const { claims, dues, leaving, noPolice, complaints, freeRooms, generateRent } = d.tasks;
  const first = (d.owner || '').split(' ')[0];
  const enquiries = d.tasks.enquiries || [];
  const setup = d.setup || {};
  const steps = [
    { done: setup.upi, to: '/admin/settings', en: 'Add your UPI ID (rent comes straight to you)', hi: 'अपना UPI ID डालें (किराया सीधे आपके खाते में)' },
    { done: setup.rooms, to: '/admin/rooms', en: 'Add your rooms & beds', hi: 'कमरे और बेड जोड़ें' },
    { done: setup.tenants, to: '/admin/tenants', en: 'Add tenants (name + mobile is enough)', hi: 'किरायेदार जोड़ें (नाम + मोबाइल काफ़ी है)' },
    { done: setup.rent, to: '/admin/rents', en: "Make this month's rent bills", hi: 'इस महीने का किराया बनाएँ' },
  ];
  const setupLeft = steps.filter((x) => !x.done).length;
  const nothing = !claims.length && !dues.length && !generateRent.count && !setupLeft;
  const qItem = queue !== null ? dues[queue] : null;

  return (
    <div className="mx-auto max-w-5xl">
      {/* Greeting */}
      <div className="mb-6">
        <h1 className="text-[22px] sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">{t('today.hello')}, {first} ji 🙏</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[13.5px] text-slate-500 dark:text-slate-400">
          <span className="font-medium text-slate-700 dark:text-slate-300">{pgName}</span>
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span>{new Date(d.date).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-600">•</span>
          <span className="hidden sm:inline">{t('today.sub')}</span>
        </p>
      </div>

      {setupLeft > 0 && (
        <section className="mb-5 rounded-2xl border border-brand-200 bg-white p-4 shadow-card sm:p-5 dark:bg-surface dark:border-white/10">
          <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">{L('Get started — 4 steps', 'शुरू करें — 4 काम')} <span className="ml-1 text-sm font-semibold text-slate-400">{4 - setupLeft}/4</span></h2>
          <p className="mt-0.5 text-[13px] text-slate-500">{L('Takes about 10 minutes. After this the app does the reminding for you.', 'करीब 10 मिनट लगेंगे। इसके बाद याद दिलाने का काम ऐप करेगा।')}</p>
          <ol className="mt-3 space-y-2">
            {steps.map((x, i) => (
              <li key={i}>
                <Link to={x.to} className={`flex items-center gap-3 rounded-xl border px-3 py-3 text-[14px] ${x.done ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-200' : 'border-slate-200 hover:border-brand-300 hover:bg-brand-50/40 dark:border-white/10'}`}>
                  {x.done
                    ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    : <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">{i + 1}</span>}
                  <span className={`flex-1 ${x.done ? 'line-through decoration-emerald-400' : 'font-medium text-slate-800 dark:text-slate-100'}`}>{L(x.en, x.hi)}</span>
                  {!x.done && <ChevronRight className="h-4 w-4 text-slate-400" />}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* KPIs */}
      <Stagger className={`grid gap-2 sm:gap-3 ${k.collected === null ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-3'}`}>
        <Kpi icon={BedDouble} label={t('kpi.beds')} num={k.filledBeds} suffix={`/${k.totalBeds}`} pct={k.occupancyPct} sub={`${k.freeBeds} ${t('kpi.free')} · ${k.occupancyPct}%`} />
        {k.collected === null ? (
          <>
            {/* Manager without money access: work counts instead of rupees */}
            <Kpi icon={Clock} tone="amber" label={L('Rent pending', 'किराया बाकी')} num={dues.length} sub={L('tenants', 'किरायेदार')} />
            <Kpi icon={Wrench} tone="slate" label={L('Open complaints', 'खुली शिकायतें')} num={complaints.length} sub={L('to fix', 'ठीक करनी हैं')} />
            <Kpi icon={Hourglass} tone="slate" label={L('Leaving soon', 'जल्द जा रहे')} num={leaving.length} sub={L('notices', 'नोटिस')} />
          </>
        ) : (
          <>
            <Kpi icon={IndianRupee} tone="green" label={t('kpi.collected')} num={k.collected} format={fmtInr} pct={k.collected + k.pending > 0 ? (k.collected / (k.collected + k.pending)) * 100 : undefined} sub={`${d.monthLabel}`} />
            <Kpi icon={Clock} tone="amber" label={t('kpi.pending')} num={k.pending} format={fmtInr} sub={t('kpi.thisMonth')} />
          </>
        )}
      </Stagger>

      {nothing && (
        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:bg-emerald-500/10 dark:border-emerald-500/20">
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          <div><p className="font-semibold text-emerald-900 dark:text-emerald-200">{t('today.allDone')}</p><p className="text-sm text-emerald-800/80 dark:text-emerald-300/80">{t('today.allDoneSub')}</p></div>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <Stagger className="space-y-4">
          {/* 1. UPI claims to confirm */}
          {claims.length > 0 && (
            <TaskCard icon={BadgeCheck} tone="gold" title={t('task.confirm')} count={claims.length} sub={t('task.confirmSub')}>
              {claims.map((r) => (
                <div key={r.id} className={rowCls}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 dark:text-white">{r.name} <span className="font-normal text-slate-400">· {t('task.room')} {r.room}</span></p>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 tabular dark:text-slate-200">{inr(r.amount)}</span> · UTR <span className="font-mono tracking-wide text-slate-700 dark:text-slate-300">{r.utr}</span> · {ago(r.claimedAt, lang)}
                    </p>
                    <BillWhy r={r} L={L} />
                  </div>
                  <div className={actCls}>
                    <button onClick={() => reject(r)} disabled={busy[`r${r.id}`]} className={`${btn} border border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300`}>
                      <X className="h-4 w-4" />{t('task.rejectBtn')}
                    </button>
                    <button onClick={() => confirm(r)} disabled={busy[`c${r.id}`]} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}>
                      {busy[`c${r.id}`] ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{t('task.confirmBtn')}
                    </button>
                  </div>
                </div>
              ))}
            </TaskCard>
          )}

          {/* Receipt hand-off after a confirm */}
          {Object.entries(receiptLinks).map(([id, r]) => (
            <div key={id} className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:bg-emerald-500/10 dark:border-emerald-500/20">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <p className="flex-1 text-sm text-emerald-900 dark:text-emerald-200">{lang === 'hi' ? `${r.name} को रसीद भेजें` : `Send receipt to ${r.name}`}</p>
              <a href={r.url} target="_blank" rel="noopener noreferrer" onClick={() => setReceiptLinks((m) => { const n = { ...m }; delete n[id]; return n; })}
                className={`${btn} bg-[#1f8a5b] text-white hover:bg-[#19744c]`}><MessageCircle className="h-4 w-4" />WhatsApp</a>
            </div>
          ))}

          {/* 2. Make this month's bills */}
          {generateRent.count > 0 && (
            <TaskCard icon={FileText} title={t('task.generate')} sub={`${generateRent.count} ${t('task.generateSub')}`}
              action={<button onClick={generate} disabled={busy.gen} className={`${btn} bg-brand-600 text-white hover:bg-brand-700`}>{busy.gen && <Loader2 className="h-4 w-4 animate-spin" />}{t('task.generateBtn')}</button>} />
          )}

          {/* 3. Dues → WhatsApp reminders */}
          {dues.length > 0 && (
            <TaskCard icon={Banknote} tone="red" title={t('task.dues')} count={dues.length} sub={t('task.duesSub')}
              action={queue === null && dues.some((r) => r.phone) ? (
                <span className="hidden sm:block"><button onClick={() => setQueue(0)} className={`${btn} bg-brand-600 text-white hover:bg-brand-700`}><Send className="h-4 w-4" />{t('task.remindAll')}</button></span>
              ) : null}>
              {queue === null && dues.some((r) => r.phone) && (
                <div className="px-4 pt-3 sm:hidden">
                  <button onClick={() => setQueue(0)} className={`${btn} w-full bg-brand-600 text-white`}><Send className="h-4 w-4" />{t('task.remindAll')}</button>
                </div>
              )}
              {qItem && (
                <div className="m-3 rounded-xl bg-brand-50 p-3 dark:bg-white/5">
                  <p className="text-[13px] text-brand-800 dark:text-brand-200">{queue + 1} {t('task.of')} {dues.length}: <b>{qItem.name}</b> · {inr(qItem.amount)}</p>
                  <div className="mt-2 flex gap-2">
                    <button onClick={async () => { await remind(qItem).catch(() => {}); }} className={`${btn} flex-1 bg-[#1f8a5b] text-white hover:bg-[#19744c]`}><MessageCircle className="h-4 w-4" />WhatsApp</button>
                    <button onClick={() => setQueue((q) => (q + 1 < dues.length ? q + 1 : null))} className={`${btn} border border-brand-200 bg-white text-brand-700 dark:bg-transparent`}>{queue + 1 < dues.length ? `${t('task.next')} →` : t('task.done')}</button>
                  </div>
                </div>
              )}
              {dues.map((r) => (
                <div key={r.id} className={rowCls}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 dark:text-white">{r.name} <span className="font-normal text-slate-400">· {t('task.room')} {r.room}</span></p>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 tabular dark:text-slate-200">{inr(r.amount)}</span>
                      {r.paid > 0 && <span className="text-emerald-700 dark:text-emerald-300"> ({inr(r.paid)} {L('paid', 'मिला')})</span>} · {r.period} ·{' '}
                      {r.status === 'overdue'
                        ? <span className="font-semibold text-orange-700">{t('task.overdue')}</span>
                        : <span>{t('task.due')} {fmtDate(r.dueDate)}</span>}
                    </p>
                    <BillWhy r={r} L={L} />
                  </div>
                  <div className={actCls}>
                    <button onClick={() => cash(r)} disabled={busy[`m${r.id}`]} className={`${btn} border border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300`}>{t('task.cash')}</button>
                    <button onClick={() => remind(r).catch((e) => toast.error(errMsg(e)))} className={`${btn} bg-[#1f8a5b] text-white hover:bg-[#19744c]`}><MessageCircle className="h-4 w-4" />{t('task.remind')}</button>
                  </div>
                </div>
              ))}
            </TaskCard>
          )}
        </Stagger>

        <Stagger className="space-y-4">
          {enquiries.length > 0 && (
            <TaskCard icon={Send} tone="gold" title={L('New enquiries (Join QR)', 'नई पूछताछ (जॉइन QR)')} count={enquiries.length}
              sub={L('Call them back today — they are looking for a bed.', 'आज ही कॉल करें — इन्हें बेड चाहिए।')}
              action={<Link to="/admin/leads" className="inline-flex items-center text-[13px] font-semibold text-brand-600">{t('task.view')}<ChevronRight className="h-4 w-4" /></Link>}>
              {enquiries.slice(0, 5).map((x) => (
                <div key={x.id} className="flex items-center gap-3 px-4 py-3 sm:px-5 border-b last:border-b-0 border-slate-100 dark:border-white/5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{x.name}</p>
                    <p className="truncate text-xs text-slate-500">{x.budget ? `${inr(x.budget)} · ` : ''}{x.note || ago(x.at, lang)}</p>
                  </div>
                  {x.phone && <a href={`tel:${x.phone}`} className={`${btn} border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200`}>{L('Call', 'कॉल')}</a>}
                  {x.phone && <a href={`https://wa.me/91${String(x.phone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Namaste ${x.name} 🙏 ${pgName} se bol rahe hain. Aapne bed ke liye poocha tha — kab dekhne aa sakte hain?`)}`} target="_blank" rel="noreferrer" className={`${btn} bg-[#1f8a5b] text-white`}><MessageCircle className="h-4 w-4" /></a>}
                </div>
              ))}
            </TaskCard>
          )}

          {leaving.length > 0 && (
            <TaskCard icon={Hourglass} tone="blue" title={t('task.leaving')} count={leaving.length}>
              {leaving.map((x) => (
                <div key={x.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1 text-sm text-slate-700 dark:text-slate-300">
                    <p><b className="text-slate-900 dark:text-white">{x.name}</b> · {t('task.room')} {x.room} · {t('task.leavesOn')} {fmtDate(x.date)}</p>
                    {x.noticeAt && (
                      <p className="text-[12.5px] text-slate-500">
                        {L('Notice given', 'नोटिस दिया')} {fmtDate(x.noticeAt)} · {x.noticeBy === 'tenant' ? L('by tenant', 'किरायेदार ने') : L('by you', 'आपने')}
                      </p>
                    )}
                  </div>
                  {d.access?.canSeeMoney !== false && (
                    <Link to="/admin/settlements" className={`${btn} border border-brand-200 text-brand-700 hover:bg-brand-50 dark:border-white/15 dark:text-brand-300`}>{t('task.settle')}</Link>
                  )}
                </div>
              ))}
            </TaskCard>
          )}

          {freeRooms.length > 0 && (
            <TaskCard icon={DoorOpen} tone="green" title={t('task.free')} count={k.freeBeds}
              action={<a href={freeShare} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#1f8a5b] text-white hover:bg-[#19744c]`}><Share2 className="h-4 w-4" /><span className="hidden sm:inline">{t('task.shareFree')}</span></a>}>
              <div className="flex flex-wrap gap-2 px-4 py-3 sm:px-5">
                {(showAllFree ? freeRooms : freeRooms.slice(0, 4)).map((r) => (
                  <span key={r.room} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[13px] font-medium text-emerald-800 tabular dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-200">
                    {t('task.room')} {r.room} · {r.free} bed · {inr(r.rent)}/{L('bed', 'बेड')}
                  </span>
                ))}
                {freeRooms.length > 4 && (
                  <button onClick={() => setShowAllFree((v) => !v)} className="rounded-lg px-2.5 py-1 text-[13px] font-semibold text-brand-600 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-white/5">
                    {showAllFree ? L('Show less', 'कम दिखाएं') : L(`+${freeRooms.length - 4} more`, `+${freeRooms.length - 4} और`)}
                  </button>
                )}
              </div>
            </TaskCard>
          )}

          {complaints.length > 0 && (
            <TaskCard icon={Wrench} tone="slate" title={t('task.complaints')} count={complaints.length}
              action={<Link to="/admin/complaints" className="inline-flex items-center text-[13px] font-semibold text-brand-600">{t('task.view')}<ChevronRight className="h-4 w-4" /></Link>}>
              {complaints.slice(0, 4).map((c) => (
                <div key={c.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5 border-b last:border-b-0 border-slate-100 dark:border-white/5">
                  <p className="flex-1 text-sm text-slate-700 dark:text-slate-300">{c.title}</p>
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${c.priority === 'urgent' || c.priority === 'high' ? 'bg-orange-50 text-orange-700' : 'bg-slate-100 text-slate-500'}`}>{c.priority}</span>
                </div>
              ))}
            </TaskCard>
          )}

          {noPolice.length > 0 && (
            <TaskCard icon={ShieldAlert} tone="slate" title={t('task.police')} count={noPolice.length}
              sub={noPolice.slice(0, 5).map((x) => x.name).join(', ') + (noPolice.length > 5 ? ` +${noPolice.length - 5}` : '')}
              action={<Link to="/admin/tenants" className="inline-flex items-center text-[13px] font-semibold text-brand-600">{t('task.view')}<ChevronRight className="h-4 w-4" /></Link>} />
          )}
        </Stagger>
      </div>
    </div>
  );
}
