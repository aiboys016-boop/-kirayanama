/**
 * Kirayanama — public, no-login rent pay page (/pay/:token).
 * The tenant opens it from the WhatsApp reminder, taps "Pay ₹X" (opens
 * GPay / PhonePe / Paytm with the owner's UPI ID and exact amount filled in),
 * then types the UTR. The owner confirms on the "Aaj" screen.
 * Money goes straight to the owner — the app never touches it.
 */
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { CheckCircle2, Clock, AlertTriangle, Phone, ShieldCheck, Loader2, Zap, Receipt } from 'lucide-react';
import { api, errMsg } from '../../api/client';
import { useLang, LangToggle } from '../../lib/i18n.jsx';
import { getDemoLead } from '../../lib/demo';
import { LogoMark } from '../../components/brand/Logo';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

export default function Pay() {
  const { token } = useParams();
  const { t, lang } = useLang();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [utr, setUtr] = useState('');
  const [amt, setAmt] = useState('');
  const L = (en, hi) => (lang === 'hi' ? hi : en);
  const [sending, setSending] = useState(false);
  const [formErr, setFormErr] = useState('');

  useEffect(() => {
    api.get(`/public/pay/${encodeURIComponent(token)}`)
      .then(({ data }) => { setD(data.data); setAmt(String(data.data.amount || '')); })
      .catch((e) => setErr(errMsg(e)));
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    const clean = utr.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9]{6,30}$/.test(clean)) { setFormErr(t('pay.utrHint')); return; }
    const sent = Number(amt);
    if (!(sent > 0)) { setFormErr(L('Enter the amount you sent', 'जितने पैसे भेजे वो लिखें')); return; }
    setSending(true); setFormErr('');
    try {
      const { data } = await api.post(`/public/pay/${encodeURIComponent(token)}/claim`, { utr: clean, amount: Math.min(sent, d.amount) });
      setD(data.data);
    } catch (e2) { setFormErr(errMsg(e2)); } finally { setSending(false); }
  };

  const demo = d?.demoPg ? getDemoLead() : null;
  const pgName = demo?.name || d?.pg?.name || '';

  return (
    <div className="min-h-screen bg-[#f7f6f2] dark:bg-night-950">
      <div className="mx-auto max-w-md px-4 pb-10 pt-4">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-500"><LogoMark size={26} /> Kirayanama</div>
          <LangToggle />
        </div>

        {!d && !err && (
          <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-brand-600" /></div>
        )}

        {err && (
          <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-card">
            <AlertTriangle className="mx-auto h-9 w-9 text-orange-600" />
            <h1 className="mt-3 text-lg font-bold text-slate-900">{t('pay.invalid')}</h1>
            <p className="mt-1 text-sm text-slate-500">{t('pay.invalidSub')}</p>
          </div>
        )}

        {d && (
          <>
            {/* Bill */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
              <div className="bg-brand-600 px-5 py-4 text-white">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-white/70">{t('pay.title')}</p>
                <h1 className="mt-0.5 text-lg font-bold leading-tight">{pgName}</h1>
                {d.pg.address && !demo && <p className="text-[12.5px] text-white/75">{d.pg.address}</p>}
                {demo?.area && <p className="text-[12.5px] text-white/75">{demo.area}, Haldwani</p>}
              </div>
              <div className="px-5 py-4">
                <p className="text-sm text-slate-500">{d.tenant}{d.room ? ` · ${t('pay.room')} ${d.room}` : ''}</p>
                <p className="text-sm text-slate-500">{t('pay.for')} <b className="text-slate-800">{d.period}</b></p>
                <dl className="mt-3 space-y-1.5 text-[14px]">
                  <Row label={t('pay.rent')} value={inr(d.breakup.rent)} />
                  {d.breakup.electricity > 0 && (
                    <Row label={<span className="inline-flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-gold-500" />{t('pay.elec')}{d.breakup.electricityMeta?.units ? <span className="text-slate-400"> ({d.breakup.electricityMeta.units} units ÷ {d.breakup.electricityMeta.occupants})</span> : null}</span>} value={inr(d.breakup.electricity)} />
                  )}
                  {d.breakup.lateFee > 0 && <Row label={t('pay.late')} value={inr(d.breakup.lateFee)} />}
                  {d.breakup.discount > 0 && <Row label={t('pay.discount')} value={`− ${inr(d.breakup.discount)}`} />}
                  {d.paidSoFar > 0 && d.status !== 'paid' && <Row label={L('Already paid', 'पहले दिए')} value={`− ${inr(d.paidSoFar)}`} />}
                </dl>
                {d.note && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600">{d.note}</p>}
                <div className="mt-3 flex items-end justify-between border-t border-dashed border-slate-200 pt-3">
                  <div>
                    <p className="text-[13px] text-slate-500">{t('pay.total')}</p>
                    {d.status !== 'paid' && d.dueDate && <p className={`text-[12px] ${d.status === 'overdue' ? 'font-semibold text-orange-700' : 'text-slate-400'}`}>{t('pay.due')}: {new Date(d.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>}
                  </div>
                  <p className="text-[30px] font-bold leading-none tracking-tight text-slate-900 tabular">{inr(d.amount)}</p>
                </div>
              </div>
            </div>

            {/* States */}
            {d.status === 'paid' && (
              <StateCard tone="green" icon={CheckCircle2} title={t('pay.paid')}
                sub={d.paidAt ? new Date(d.paidAt).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}>
                {d.receiptId && <Link to={`/verify/${d.receiptId}`} className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200"><Receipt className="h-4 w-4" />{t('pay.receipt')}</Link>}
              </StateCard>
            )}
            {d.status !== 'paid' && d.claim.status === 'claimed' && (
              <StateCard tone="gold" icon={Clock} title={t('pay.claimed')} sub={t('pay.claimedSub')}>
                <p className="mt-2 text-[13px] text-slate-600">UTR: <span className="font-mono font-semibold">{d.claim.utr}</span></p>
              </StateCard>
            )}

            {d.status !== 'paid' && d.claim.status !== 'claimed' && (
              <>
                {d.claim.status === 'rejected' && (
                  <StateCard tone="red" icon={AlertTriangle} title={t('pay.rejected')} sub={`UTR ${d.claim.utr}${d.claim.note ? ` — ${d.claim.note}` : ''}`} />
                )}

                {d.upi.configured ? (
                  <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
                    <p className="text-[12px] font-bold uppercase tracking-wider text-slate-400">1</p>
                    <a href={d.upi.intent} className="mt-1 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 text-[17px] font-bold text-white shadow-soft transition-transform active:scale-[0.98]">
                      {t('pay.btn')} {inr(d.amount)}
                    </a>
                    <p className="mt-2 text-center text-[12.5px] text-slate-500">{t('pay.withUpi')} · GPay · PhonePe · Paytm · BHIM</p>
                    {!isMobile() && (
                      <div className="mt-4 flex flex-col items-center">
                        <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200"><QRCodeCanvas value={d.upi.intent} size={180} level="M" marginSize={2} fgColor="#0f172a" /></div>
                        <p className="mt-2 text-[12.5px] text-slate-500">{t('pay.scan')}</p>
                      </div>
                    )}
                    <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-center text-[12.5px] text-slate-600">{t('pay.to')}: <b>{demo?.name || d.upi.payee}</b> · <span className="font-mono">{d.upi.vpa}</span></p>

                    <form onSubmit={submit} className="mt-5 border-t border-slate-100 pt-4">
                      <p className="text-[12px] font-bold uppercase tracking-wider text-slate-400">2</p>
                      <label htmlFor="utr" className="mt-1 block text-[15px] font-semibold text-slate-900">{t('pay.step2')}</label>
                      <input id="utr" inputMode="numeric" autoComplete="off" value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="e.g. 434812907765" maxLength={30}
                        className="mt-2 h-12 w-full rounded-xl border border-slate-300 bg-white px-4 font-mono text-[16px] tracking-wider outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10" />
                      <label htmlFor="amt" className="mt-3 block text-[14px] font-semibold text-slate-900">{L('Amount you sent (₹)', 'कितने पैसे भेजे (₹)')}</label>
                      <input id="amt" type="number" inputMode="numeric" min={1} max={d.amount} value={amt} onChange={(e) => setAmt(e.target.value)}
                        className="mt-2 h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-[16px] tabular outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10" />
                      {Number(amt) > 0 && Number(amt) < d.amount && (
                        <p className="mt-1.5 text-[12.5px] text-amber-700">{L(`Part payment — ${inr(d.amount - Number(amt))} will still be due.`, `आंशिक भुगतान — ${inr(d.amount - Number(amt))} बाकी रहेंगे।`)}</p>
                      )}
                      <p className={`mt-1.5 text-[12.5px] ${formErr ? 'text-orange-700' : 'text-slate-500'}`}>{formErr || t('pay.utrHint')}</p>
                      <button type="submit" disabled={sending} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-[15px] font-semibold text-white disabled:opacity-60">
                        {sending && <Loader2 className="h-4 w-4 animate-spin" />}{t('pay.submit')}
                      </button>
                    </form>
                  </div>
                ) : (
                  <StateCard tone="slate" icon={AlertTriangle} title={t('pay.noUpi')} />
                )}
              </>
            )}

            {d.pg.phone && !demo && (
              <a href={`tel:${d.pg.phone.replace(/\s+/g, '')}`} className="mt-4 flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700"><Phone className="h-4 w-4" />{t('pay.call')}</a>
            )}
            <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[12px] text-slate-400"><ShieldCheck className="h-3.5 w-3.5" />{t('pay.safe')}</p>
          </>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-slate-600">{label}</dt>
      <dd className="font-medium text-slate-900 tabular">{value}</dd>
    </div>
  );
}

function StateCard({ tone, icon: Icon, title, sub, children }) {
  const tones = {
    green: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    gold: 'border-gold-100 bg-gold-50 text-slate-900',
    red: 'border-orange-200 bg-orange-50 text-orange-900',
    slate: 'border-slate-200 bg-white text-slate-800',
  };
  const ic = { green: 'text-emerald-600', gold: 'text-gold-600', red: 'text-orange-600', slate: 'text-slate-500' };
  return (
    <div className={`mt-4 rounded-2xl border p-5 text-center ${tones[tone]}`}>
      <Icon className={`mx-auto h-8 w-8 ${ic[tone]}`} />
      <p className="mt-2 text-[16px] font-bold">{title}</p>
      {sub && <p className="mt-1 text-[13.5px] opacity-80">{sub}</p>}
      {children}
    </div>
  );
}
