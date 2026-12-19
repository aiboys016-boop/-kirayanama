/**
 * Kirayanama — Join QR. The owner prints one QR for the reception wall.
 * A new tenant scans → public enquiry/booking form (name, phone, college,
 * move-in date) → shows up in the owner's Leads/Bookings to approve.
 */
import { useEffect, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Printer, Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../api/client';
import { useLang } from '../../lib/i18n.jsx';
import { pgDisplayName } from '../../lib/demo';
import { LogoMark } from '../../components/brand/Logo';

export default function JoinQR() {
  const { t, lang } = useLang();
  const [slug, setSlug] = useState(null);
  const [name, setName] = useState('');
  useEffect(() => {
    api.get('/dashboard/today').then(({ data }) => { setSlug(data.data.pg.slug); setName(data.data.pg.name); }).catch(() => {});
  }, []);
  const url = `${window.location.origin}/book${slug ? `?org=${slug}` : ''}`;
  const pg = pgDisplayName(name);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 print:hidden">
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">{t('qr.title')}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('qr.sub')}</p>
      </div>

      {/* Printable poster */}
      <div className="mx-auto max-w-sm rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-card print:shadow-none print:border-0">
        <div className="flex items-center justify-center gap-2"><LogoMark size={30} /><span className="text-[13px] font-semibold text-slate-500">Kirayanama</span></div>
        <h2 className="mt-4 text-2xl font-bold text-slate-900">{pg}</h2>
        <p className="mt-1 text-[15px] font-medium text-brand-700">{lang === 'hi' ? 'नए किरायेदार? स्कैन करें' : 'New here? Scan to join'}</p>
        <div className="mx-auto mt-5 inline-block rounded-2xl bg-white p-3 ring-2 ring-brand-600">
          <QRCodeCanvas value={url} size={220} level="M" marginSize={2} fgColor="#10294a" />
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-slate-600">
          {lang === 'hi' ? 'अपना नाम, फ़ोन, कॉलेज और आने की तारीख भरें। मालिक आपको कमरा देंगे।' : 'Fill your name, phone, college and move-in date. The owner will assign your bed.'}
        </p>
        <div className="mx-auto mt-4 h-1 w-16 rounded-full bg-gold-500" />
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-2 print:hidden">
        <button onClick={() => window.print()} className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"><Printer className="h-4 w-4" />{t('qr.print')}</button>
        <button onClick={() => { navigator.clipboard?.writeText(url); toast.success('Link copied'); }} className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700"><Copy className="h-4 w-4" />Copy link</button>
      </div>
    </div>
  );
}
