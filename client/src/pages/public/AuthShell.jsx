import { Link } from 'react-router-dom';
import { BedDouble, IndianRupee, MessageCircle } from 'lucide-react';
import { LogoMark, LogoMono } from '../../components/brand/Logo';

const PROOF = [
  { icon: IndianRupee, label: 'UPI rent, 0% fee' },
  { icon: MessageCircle, label: 'WhatsApp reminders' },
  { icon: BedDouble, label: 'Beds & tenants' },
];

/**
 * Two-pane auth shell: a clean white form on the left and a branded photo
 * panel on the right. The entrance is a light CSS fade-up (no heavy JS
 * animation library) so the form is usable instantly, even on slow phones.
 * prefers-reduced-motion turns it off (see index.css).
 */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2 dark:bg-sidebar">
      {/* ───────────────── FORM (left) ───────────────── */}
      <div className="flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="auth-logo kt-fade-up group mb-10 inline-flex items-center gap-2.5">
            <LogoMark size={40} className="transition-transform group-hover:scale-105" />
            <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">Kirayanama</span>
          </Link>
          <h1 style={{ animationDelay: '60ms' }} className="kt-fade-up text-[26px] font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white">{title}</h1>
          {subtitle && <p style={{ animationDelay: '100ms' }} className="auth-sub kt-fade-up mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
          <div style={{ animationDelay: '140ms' }} className="auth-body kt-fade-up mt-8">{children}</div>
          {footer && <div className="auth-footer mt-6 text-center text-sm text-slate-500">{footer}</div>}
        </div>
      </div>

      {/* ───────────────── BRAND PANEL (right) ───────────────── */}
      <div className="relative hidden flex-col overflow-hidden bg-brand-900 p-10 lg:flex">
        {/* a real co-living room, lightly tinted to the brand (Pexels — free license) */}
        <img src="/auth-room.jpg" alt="" className="kt-photo absolute inset-0 h-full w-full object-cover" />
        {/* gentle blue tint — keeps the brand feel without darkening the photo */}
        <div className="absolute inset-0 bg-brand-500/12 mix-blend-multiply" />
        {/* legibility scrims only where text sits: bottom (motto) + left (wordmark) */}
        <div className="absolute inset-0 bg-gradient-to-t from-brand-900/72 via-brand-900/5 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-900/40 via-transparent to-transparent" />

        {/* wordmark */}
        <div className="auth-wordmark relative flex items-center gap-2.5">
          <LogoMono size={30} className="text-white drop-shadow" />
          <span className="text-lg font-extrabold tracking-tight text-white drop-shadow">Kirayanama</span>
        </div>

        {/* spacer keeps the motto pinned to the bottom */}
        <div className="flex-1" />

        {/* motto + proof */}
        <div className="relative">
          <p className="text-[30px] font-bold tracking-tight leading-[1.1] text-white drop-shadow-[0_2px_10px_rgba(11,16,24,0.5)]">
            Rent, rooms and tenants.<br />All on your phone.
          </p>
          <p className="auth-proof mt-2.5 text-sm text-white/80">Simple PG management, made in India.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {PROOF.map(({ icon: Icon, label }) => (
              <span key={label} className="auth-proof inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/20 backdrop-blur-sm">
                <Icon className="h-3.5 w-3.5" /> {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
