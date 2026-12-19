import { useState } from 'react';
import toast from 'react-hot-toast';
import { LogOut, CheckCircle2 } from 'lucide-react';
import { api, errMsg } from '../api/client';
import { Card, Button, Field, Input, Modal, fmtDate } from './ui';
import { useLang } from '../lib/i18n';

/**
 * Tenant-side "I'm leaving" notice. Once sent, the date is saved and the owner
 * is told — the tenant sees a confirmation they can screenshot, so nobody can
 * later say "you never gave notice" to hold back the deposit.
 */
export default function NoticeCard({ profile, noticeDays = 30, onDone }) {
  const { lang } = useLang();
  const L = (en, hi) => (lang === 'hi' ? hi : en);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const notice = profile?.notice;
  if (!profile || profile.status !== 'active') return null;

  const minDate = new Date().toISOString().slice(0, 10);
  const defDate = new Date(Date.now() + noticeDays * 86400000);

  const send = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/tenants/me/notice', { moveOutDate: date || undefined, reason: reason || undefined });
      const n = data.data;
      toast.success(L('Notice sent to the owner', 'नोटिस मालिक को भेज दिया'));
      if (n.shortByDays > 0) toast(L(`That is ${n.shortByDays} days less than the ${noticeDays}-day notice period`, `यह ${noticeDays} दिन के नोटिस से ${n.shortByDays} दिन कम है`), { icon: 'ℹ️' });
      setOpen(false);
      onDone?.();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  if (notice?.givenAt) {
    return (
      <Card>
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none text-emerald-600" />
          <div className="text-sm text-slate-700 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">{L('Notice to leave — saved', 'जाने का नोटिस — दर्ज है')}</p>
            <p>{L('Given on', 'दिया')} <b>{fmtDate(notice.givenAt)}</b>{profile.moveOutDate ? <> · {L('leaving on', 'जाने की तारीख')} <b>{fmtDate(profile.moveOutDate)}</b></> : null}</p>
            <p className="mt-1 text-[12.5px] text-slate-500">{L('The owner has been told. Changed your mind? Ask the owner to cancel it.', 'मालिक को बता दिया गया है। इरादा बदला? मालिक से कैंसिल करवा लें।')}</p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold text-slate-900 dark:text-white">{L('Planning to leave?', 'PG छोड़ने का प्लान है?')}</p>
            <p className="text-slate-500">{L(`Give notice here — the date is saved. Notice period: ${noticeDays} days.`, `यहाँ नोटिस दें — तारीख दर्ज रहेगी। नोटिस अवधि: ${noticeDays} दिन।`)}</p>
          </div>
          <Button variant="secondary" onClick={() => setOpen(true)}><LogOut className="h-4 w-4" /> {L('Give notice', 'नोटिस दें')}</Button>
        </div>
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title={L('Notice to leave', 'जाने का नोटिस')}>
        <div className="space-y-4">
          <Field label={L('Leaving on', 'जाने की तारीख')} hint={L(`Blank = ${fmtDate(defDate)} (${noticeDays} days from today)`, `खाली = ${fmtDate(defDate)} (आज से ${noticeDays} दिन)`)}>
            <Input type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={L('Reason', 'कारण')} hint={L('Optional', 'ज़रूरी नहीं')}>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={L('e.g. exams over', 'जैसे: पेपर खत्म')} />
          </Field>
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            {L('The owner gets a message right away. Clear any rent due before leaving so your deposit comes back quickly.', 'मालिक को तुरंत मैसेज जाएगा। जाने से पहले बकाया किराया दे दें ताकि डिपॉज़िट जल्दी वापस मिले।')}
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setOpen(false)}>{L('Cancel', 'रद्द')}</Button>
            <Button onClick={send} loading={busy}>{L('Send notice', 'नोटिस भेजें')}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
