import { Link } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { LogoMark, LogoMono } from '../../components/brand/Logo';
import { STORY, useStory, StoryPhotos, StoryBars, StoryCard } from '../../components/brand/PhotoStory';

const PROOF = ['UPI rent, 0% fee', 'WhatsApp reminders', 'Beds & tenants', 'Hindi & English'];

/**
 * Two-pane auth shell.
 * - Desktop: form on the left, a sticky photo panel on the right (a PG owner
 *   checking rent on his phone) with one honest product card + the motto.
 * - Phone: the same photo as a short banner, the form sheet slides over it.
 * The entrance is a light CSS fade-up so the form is usable instantly, even on
 * slow phones; prefers-reduced-motion turns it off (see index.css).
 */
export default function AuthShell({ title, subtitle, children, footer }) {
  const [slide, setSlide] = useStory();
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] dark:bg-sidebar">
      {/* ───────────── PHONE BANNER ───────────── */}
      <div className="relative h-40 overflow-hidden bg-brand-900 sm:h-48 lg:hidden">
        <StoryPhotos index={slide} wide />
        <div className="absolute inset-0 bg-gradient-to-b from-brand-900/60 via-brand-900/10 to-transparent" />
        <StoryBars index={slide} onPick={setSlide} className="relative px-5 pt-3" />
        <Link to="/" className="relative flex items-center gap-2 px-5 pt-2 text-white">
          <LogoMono size={26} className="drop-shadow" />
          <span className="text-[17px] font-bold tracking-tight drop-shadow">Kirayanama</span>
        </Link>
      </div>

      {/* ───────────── FORM ───────────── */}
        <div className="relative -mt-5 flex flex-col rounded-t-[24px] bg-white px-5 pb-8 pt-7 sm:-mt-6 sm:px-12 lg:mt-0 lg:min-h-screen lg:rounded-none lg:pt-8 dark:bg-sidebar">
        <div className="hidden items-center justify-between lg:flex">
          <Link to="/" className="auth-logo group inline-flex items-center gap-2.5">
            <LogoMark size={36} className="transition-transform group-hover:scale-105" />
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Kirayanama</span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-white/5 dark:hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center lg:py-10">
          <div className="w-full max-w-[400px]">
            <h1 style={{ animationDelay: '40ms' }} className="kt-fade-up text-[28px] font-bold leading-tight tracking-tight text-slate-900 dark:text-white">{title}</h1>
            {subtitle && <p style={{ animationDelay: '80ms' }} className="auth-sub kt-fade-up mt-2 text-[15px] text-slate-500 dark:text-slate-400">{subtitle}</p>}
            <div style={{ animationDelay: '120ms' }} className="auth-body kt-fade-up mt-8">{children}</div>
            {footer && <div className="auth-footer mt-8 border-t border-slate-100 pt-6 text-center text-sm text-slate-500 dark:border-white/10">{footer}</div>}
          </div>
        </div>

        <p className="mt-6 hidden text-center text-xs text-slate-400 lg:block">
          © {new Date().getFullYear()} Kirayanama · <Link to="/terms" className="hover:text-slate-600">Terms</Link> · <Link to="/privacy" className="hover:text-slate-600">Privacy</Link>
        </p>
      </div>

      {/* ───────────── PHOTO PANEL (desktop) ───────────── */}
      <div className="relative hidden lg:block">
        <div className="sticky top-0 h-screen overflow-hidden bg-brand-900 p-4">
          <div className="relative h-full overflow-hidden rounded-[28px]">
            <StoryPhotos index={slide} />
            {/* scrim only where the text sits */}
            <div className="absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-[#0b1d36]/90 via-brand-900/45 to-transparent" />
            <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0b1d36]/40 to-transparent" />
            <StoryBars index={slide} onPick={setSlide} className="absolute inset-x-8 top-6" />

            {/* one real product moment, matching the photo */}
            <StoryCard index={slide} className="auth-card absolute left-8 top-12 w-[268px]" />

            <div className="absolute inset-x-0 bottom-0 p-9">
              <p key={slide} className="kt-story-card flex min-h-[72px] max-w-md items-end text-[32px] font-bold leading-[1.12] tracking-tight text-white">
                {STORY[slide].title}
              </p>
              <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-white/80">Made for PG and hostel owners in India — simple enough to run from your phone.</p>
              <ul className="mt-6 grid max-w-md grid-cols-2 gap-x-4 gap-y-2.5">
                {PROOF.map((label) => (
                  <li key={label} className="auth-proof flex items-center gap-2 text-sm font-medium text-white/90">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25"><Check className="h-3 w-3" strokeWidth={3} /></span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
