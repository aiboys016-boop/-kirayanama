import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, Check, Menu, X, Plus, MessageCircle, Smartphone, BadgeCheck, Languages, Timer, Wallet,
  Zap, ReceiptText, HandCoins, ShieldCheck, UserCog, XCircle, CheckCircle2, Play,
  Star, BedDouble, Rupee,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LogoMark } from '../../components/brand/Logo';
import { warmUp } from '../../api/client';
import { useLang, LangToggle } from '../../lib/i18n.jsx';
import { useStory, StoryPhotos, StoryBars, StoryCard } from '../../components/brand/PhotoStory';
import { NAV, HERO, FACTS, PAIN, STEPS, SHOWCASE, PRICE, FAQ, CTA, FOOT } from './landingCopy';

/* One easing curve for the whole site — quick start, soft landing. */
const EASE = [0.22, 1, 0.36, 1];
// Scroll reveals fade opacity only: framer runs opacity on the GPU (WAAPI), so scrolling
// never waits on JavaScript. The hero keeps its one-time rise (heroItem) on load.
const reveal = {
  initial: { opacity: 0 },
  whileInView: { opacity: 1 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5, ease: EASE },
};
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } } };
const item = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.5, ease: EASE } } };
const heroItem = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } } };
const inView = { initial: 'hidden', whileInView: 'show', viewport: { once: true, margin: '-60px' } };

const FACT_ICONS = [Wallet, Timer, Smartphone, Languages];
const MORE_ICONS = { wa: MessageCircle, elec: Zap, exp: ReceiptText, dep: HandCoins, police: ShieldCheck, staff: UserCog };

/* Payments the hero toast cycles through (sample data, like the demo). */
const PAYMENTS = [
  { amt: '₹5,500', who: 'Sakshi · Room 103 · UPI' },
  { amt: '₹7,500', who: 'Priya · Room 101 · UPI' },
  { amt: '₹3,800', who: 'Komal · Room 204 · Cash' },
];

/* ── Building blocks ─────────────────────────────────────────────── */
function Section({ id, className = '', children }) {
  return <section id={id} className={`mx-auto max-w-6xl px-5 sm:px-8 ${className}`}>{children}</section>;
}
function Heading({ kicker, title, sub, center }) {
  return (
    <motion.div {...reveal} className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {kicker && <p className="text-sm font-semibold text-brand-600">{kicker}</p>}
      <h2 className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[36px]">{title}</h2>
      {sub && <p className="mt-3 text-[16px] leading-relaxed text-slate-600">{sub}</p>}
    </motion.div>
  );
}
function PrimaryBtn({ to, children, className = '' }) {
  return (
    <Link to={to} className={`group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(29,78,137,0.8)] transition duration-200 hover:-translate-y-px hover:bg-brand-700 active:translate-y-0 ${className}`}>
      {children} <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  );
}
function SecondaryBtn({ to, children, className = '' }) {
  return (
    <Link to={to} className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-[15px] font-semibold text-slate-800 transition-colors duration-200 hover:border-slate-400 hover:bg-slate-50 ${className}`}>
      {children}
    </Link>
  );
}

/** A real app screenshot inside a simple phone frame. */
function PhoneShot({ src, alt, className = '', float = false, eager = false }) {
  const reduce = useReducedMotion();
  return (
    <div
      className={`rounded-[2.4rem] bg-slate-900 p-2.5 shadow-[0_40px_80px_-30px_rgba(15,23,42,0.55)] ${float && !reduce ? 'kt-float' : ''} ${className}`}
    >
      <div className="relative overflow-hidden rounded-[1.9rem] bg-white">
        <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" fetchpriority={eager ? 'high' : undefined} className="block aspect-[390/780] w-full object-cover object-top" />
      </div>
    </div>
  );
}

/* The hero visual: our real Today screen in a phone, with payments
   arriving one after another — the moment the product is about. */
function HeroPhone({ L }) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return undefined;
    const id = setInterval(() => setI((n) => (n + 1) % PAYMENTS.length), 3200);
    return () => clearInterval(id);
  }, [reduce]);
  const p = PAYMENTS[i];
  return (
    <div className="relative isolate mx-auto w-[78%] max-w-[250px] sm:w-auto sm:max-w-[320px]">
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: EASE }}>
        <PhoneShot src="/shot-today.jpg" alt="Kirayanama Today screen on a phone" float eager />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 1.1, ease: EASE }}
        className="absolute -right-3 top-24 w-[214px] overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.35)] sm:-right-16"
      >
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <BadgeCheck className="h-[18px] w-[18px]" />
          </span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={i} className="min-w-0"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28, ease: EASE }}>
              <p className="text-[13px] font-semibold text-slate-900">{p.amt} {L(HERO.received)}</p>
              <p className="text-xs text-slate-500">{p.who}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 1.5, ease: EASE }}
        className="absolute -left-3 bottom-20 w-[224px] rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.35)] sm:-left-16"
      >
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-50 text-green-600">
            <MessageCircle className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-slate-900">3 {L(HERO.reminders)}</p>
            <p className="text-xs text-slate-500">{L(HERO.remindersSub)}</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* 49-second explainer (Hindi voiceover), rendered with HyperFrames from the real app screens. */
const VIDEOS = {
  wide: { src: '/kirayanama-demo-laptop.mp4', poster: '/kirayanama-demo-laptop-poster.jpg', ratio: '16 / 9',
    cls: 'w-[min(92vw,1120px)] max-h-[78vh]' },
  phone: { src: '/kirayanama-video.mp4', poster: '/kirayanama-video-poster.jpg', ratio: '9 / 16',
    cls: 'max-h-[78vh] w-auto' },
};

function VideoModal({ open, onClose, L }) {
  const [kind, setKind] = useState('phone');
  useEffect(() => {
    if (!open) return undefined;
    setKind(window.matchMedia('(min-width: 768px)').matches ? 'wide' : 'phone');
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  const v = VIDEOS[kind];
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4" onClick={onClose}
          role="dialog" aria-modal="true" aria-label={L(HERO.video)}>
          <motion.div initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}
            className="relative flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 inline-flex rounded-full bg-white/10 p-1 text-[13px] font-semibold" role="tablist">
              {[['wide', HERO.tabWide], ['phone', HERO.tabPhone]].map(([k, label]) => (
                <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
                  className={`rounded-full px-4 py-1.5 transition-colors ${kind === k ? 'bg-white text-slate-900' : 'text-white/80 hover:text-white'}`}>
                  {L(label)}
                </button>
              ))}
            </div>
            <div className="relative">
              <video key={kind} src={v.src} poster={v.poster} controls autoPlay playsInline
                className={`block rounded-2xl bg-black shadow-2xl ${v.cls}`} style={{ aspectRatio: v.ratio }} />
              <button onClick={onClose} aria-label="Close"
                className="absolute -right-3 -top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-800 shadow-lg transition-transform hover:scale-105">
                <X className="h-5 w-5" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* Register vs Kirayanama — the owner's real monthly pain, side by side. */
function PainCompare({ L }) {
  return (
    <motion.div variants={stagger} {...inView} className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-35px_rgba(15,23,42,0.35)]">
      <div className="hidden grid-cols-2 border-b border-slate-200 text-[13px] font-semibold sm:grid">
        <p className="flex items-center gap-2 bg-slate-50 px-6 py-3.5 text-slate-500"><XCircle className="h-4 w-4 text-slate-400" />{L(PAIN.before)}</p>
        <p className="flex items-center gap-2 bg-brand-50/60 px-6 py-3.5 text-brand-700"><CheckCircle2 className="h-4 w-4 text-brand-600" />{L(PAIN.after)}</p>
      </div>
      {PAIN.rows.map((r, idx) => (
        <motion.div variants={item} key={idx} className="grid border-b border-slate-100 last:border-b-0 sm:grid-cols-2">
          <div className="flex items-start gap-3 bg-slate-50/60 px-5 py-4 sm:px-6">
            <XCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-slate-300" />
            <p className="text-[14.5px] leading-snug text-slate-500 line-through decoration-slate-300/80">{L(r.b)}</p>
          </div>
          <div className="flex items-start gap-3 px-5 py-4 sm:px-6">
            <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand-600" />
            <p className="text-[14.5px] font-medium leading-snug text-slate-800">{L(r.a)}</p>
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
}

/* Features as tabs: one phone, three real screens. Keeps the page short —
   the visitor taps what they care about instead of scrolling past it. */
function FeatureTabs({ L }) {
  const [t, setT] = useState(0);
  const rows = SHOWCASE.rows;
  const row = rows[t];
  return (
      <div className="mt-8 grid items-center gap-6 lg:mt-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
      <div>
        <div role="tablist" className="relative grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-[13.5px] font-semibold sm:text-sm">
          {rows.map((r, k) => (
            <button key={r.img} role="tab" aria-selected={t === k} onClick={() => setT(k)}
              className={`relative rounded-lg px-2 py-2.5 transition-colors ${t === k ? 'text-brand-700' : 'text-slate-500 hover:text-slate-800'}`}>
              {t === k && <motion.span layoutId="feature-tab" className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_3px_rgba(15,23,42,0.12)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <span className="relative">{L(r.tab)}</span>
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={t} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease: EASE }}
            className="mt-6 lg:min-h-[300px]">
            <h3 className="text-[22px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[28px]">{L(row.title)}</h3>
            <p className="mt-3 text-[15.5px] leading-relaxed text-slate-600">{L(row.desc)}</p>
            <ul className="mt-5 space-y-2.5">
              {row.points.map((pt, k) => (
                <li key={k} className="flex items-start gap-3 text-[15px] text-slate-700">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white"><Check className="h-3 w-3" strokeWidth={3} /></span>
                  {L(pt)}
                </li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="relative isolate mx-auto w-[82%] max-w-[230px] sm:w-auto sm:max-w-[270px]">
        <div className="pointer-events-none absolute -inset-6 -z-10 rounded-[3rem] bg-brand-50" />
        <div className="rounded-[2.4rem] bg-slate-900 p-2.5 shadow-[0_40px_80px_-30px_rgba(15,23,42,0.55)]">
          <div className="relative aspect-[390/780] overflow-hidden rounded-[1.9rem] bg-white">
            <AnimatePresence initial={false}>
              <motion.img key={row.img} src={row.img} alt={L(row.title)}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}
                className="absolute inset-0 h-full w-full object-cover object-top" />
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

/* "How many beds?" — shows the plan and what it costs per bed. */
function BedCalculator({ L, yearly }) {
  const [beds, setBeds] = useState(24);
  const plan = PRICE.plans.find((p) => beds <= p.max) || PRICE.plans[2];
  const monthly = yearly ? plan.y / 12 : plan.m;
  const perBed = monthly / beds;
  const perDay = monthly / 30;
  const fmt = (n) => (n < 10 ? n.toFixed(1).replace(/\.0$/, '') : Math.round(n).toLocaleString('en-IN'));
  const pct = ((beds - 5) / (150 - 5)) * 100;
  return (
    <motion.div {...reveal} className="mx-auto mt-8 max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-[15px] font-semibold text-slate-900">{L(PRICE.calcTitle)}</p>
        <p className="text-[28px] font-bold leading-none tracking-tight text-brand-700 tabular-nums">{beds} <span className="text-[15px] font-semibold text-slate-500">{L(PRICE.calcBeds)}</span></p>
      </div>
      <input
        type="range" min={5} max={150} step={1} value={beds} onChange={(e) => setBeds(Number(e.target.value))}
        aria-label={L(PRICE.calcTitle)}
        className="kt-range mt-5 w-full"
        style={{ background: `linear-gradient(to right, var(--color-brand-600) ${pct}%, #e2e8f0 ${pct}%)` }}
      />
      <div className="mt-6 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-slate-50 px-2 py-3">
          <p className="text-[12px] font-medium text-slate-500">{L(PRICE.calcPlan)}</p>
          <p className="mt-1 text-[16px] font-bold text-slate-900 sm:text-[18px]">{plan.name}</p>
        </div>
        <div className="rounded-xl bg-brand-50 px-2 py-3">
          <p className="text-[12px] font-medium text-brand-700">{L(PRICE.calcPerBed)}</p>
          <p className="mt-1 text-[20px] font-bold text-brand-700 tabular-nums sm:text-[22px]">₹{fmt(perBed)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 px-2 py-3">
          <p className="text-[12px] font-medium text-slate-500">{L(PRICE.calcDay)}</p>
          <p className="mt-1 text-[16px] font-bold text-slate-900 tabular-nums sm:text-[18px]">₹{fmt(perDay)}</p>
        </div>
      </div>
    </motion.div>
  );
}

function PriceTier({ plan, yearly, L }) {
  const { name, m, y, blurb, features, popular, cta } = plan;
  return (
    <motion.div variants={item}
      className={`relative flex w-[88%] max-w-[340px] shrink-0 snap-center flex-col rounded-2xl p-5 sm:p-7 lg:w-auto lg:max-w-none ${popular ? 'order-first lg:order-none ' : ''}${popular ? 'bg-brand-600 text-white shadow-[0_30px_60px_-30px_rgba(29,78,137,0.9)]' : 'border border-slate-200 bg-white text-slate-900'}`}>
      {popular && <span className="absolute -top-3 left-6 rounded-full bg-gold-500 px-3 py-1 text-xs font-semibold text-slate-900">{L(PRICE.popular)}</span>}
      <p className={`text-[15px] font-semibold ${popular ? 'text-brand-100' : 'text-slate-600'}`}>{name}</p>
      <div className="mt-3 flex items-end gap-1.5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={yearly ? 'y' : 'm'}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}
            className="text-[40px] font-bold leading-none tracking-tight tabular-nums">
            ₹{(yearly ? y : m).toLocaleString('en-IN')}
          </motion.span>
        </AnimatePresence>
        <span className={`mb-1 text-sm ${popular ? 'text-brand-100' : 'text-slate-500'}`}>{yearly ? L(PRICE.perYear) : L(PRICE.perMonth)}</span>
      </div>
      <p className={`mt-2 text-sm ${popular ? 'text-brand-100' : 'text-slate-500'}`}>{L(blurb)}</p>
      <Link to="/register"
        className={`mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors duration-200 ${popular ? 'bg-white text-brand-700 hover:bg-brand-50' : 'bg-slate-900 text-white hover:bg-slate-800'}`}>
        {L(cta)} <ArrowRight className="h-4 w-4" />
      </Link>
      <ul className="mt-6 space-y-2.5">
        {features.map((f) => (
          <li key={f.en} className={`flex items-start gap-2.5 text-sm ${popular ? 'text-white/90' : 'text-slate-600'}`}>
            <Check className={`mt-0.5 h-4 w-4 shrink-0 ${popular ? 'text-gold-400' : 'text-brand-600'}`} strokeWidth={2.5} /> {L(f)}
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

/* The CTA photo: the same three real-life moments as the login page. */
function CtaStory() {
  const [slide, setSlide] = useStory();
  return (
    <>
      <StoryPhotos index={slide} />
      <StoryBars index={slide} onPick={setSlide} className="absolute left-28 right-6 top-5" />
      <StoryCard index={slide} className="absolute bottom-6 right-6 w-[240px]" />
    </>
  );
}

function Faq({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-200">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
          className="flex w-full items-center justify-between gap-4 py-4 text-left">
        <span className="text-[15px] font-semibold text-slate-900 sm:text-[16px]">{q}</span>
        <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ duration: 0.2 }}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
          <Plus className="h-4 w-4" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="a" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }} className="overflow-hidden">
            <p className="max-w-2xl pb-5 text-[15px] leading-relaxed text-slate-600">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const { lang } = useLang();
  const L = (o) => (o ? (lang === 'hi' ? o.hi : o.en) : '');
  const [mobileNav, setMobileNav] = useState(false);
  const [yearly, setYearly] = useState(false);
  const [showBar, setShowBar] = useState(false);
  const [wa, setWa] = useState('');
  const [video, setVideo] = useState(false);
  const year = new Date().getFullYear();

  // Wake the server and pre-download the login / signup pages while the
  // visitor reads — so "Log in" and "Start free" open instantly.
  useEffect(() => {
    warmUp();
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
    idle(() => { import('./Login.jsx'); import('./Register.jsx'); });
  }, []);
  // Phone-only sticky CTA once the hero buttons scroll away.
  useEffect(() => {
    let raf = 0; let last = null;
    const check = () => { raf = 0; const v = window.scrollY > 640; if (v !== last) { last = v; setShowBar(v); } };
    const on = () => { if (!raf) raf = requestAnimationFrame(check); };
    check();
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);

  const waLink = wa ? `https://wa.me/${wa.length === 10 ? `91${wa}` : wa}?text=${encodeURIComponent('Namaste, mujhe Kirayanama ke baare mein jaanna hai.')}` : '';
  const navLinks = [[L(NAV.how), '#how'], [L(NAV.features), '#features'], [L(NAV.pricing), '#pricing'], [L(NAV.faq), '#faq']];
  const hi = lang === 'hi';

  return (
    <div className={`min-h-screen bg-white text-slate-900 selection:bg-brand-100 ${hi ? 'kt-hi' : ''}`}>
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/[0.97]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <a href="#top" className="flex items-center gap-2.5">
            <LogoMark size={32} />
            <span className="text-[17px] font-bold tracking-tight">Kirayanama</span>
          </a>
          <nav className="hidden items-center gap-7 md:flex">
            {navLinks.map(([l, h]) => (
              <a key={h} href={h} className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900">{l}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <LangToggle />
            <div className="hidden items-center gap-2 md:flex">
              {user ? (
                <Link to={`/${user.role}`} className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700">{L(NAV.dashboard)}</Link>
              ) : (
                <>
                  <Link to="/login" className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-semibold text-slate-700 transition-colors hover:text-slate-900">{L(NAV.login)}</Link>
                  <Link to="/register" className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700">{L(NAV.start)}</Link>
                </>
              )}
            </div>
            <button className="-mr-2 p-2 text-slate-700 md:hidden" onClick={() => setMobileNav((o) => !o)} aria-label="Menu">
              {mobileNav ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {mobileNav && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE }} className="overflow-hidden border-t border-slate-200/70 md:hidden">
              <div className="px-5 py-3">
                {navLinks.map(([l, h]) => (
                  <a key={h} href={h} onClick={() => setMobileNav(false)} className="block rounded-lg px-3 py-2.5 text-[15px] font-medium text-slate-700 hover:bg-slate-50">{l}</a>
                ))}
                <div className="mt-2 grid grid-cols-2 gap-2 pb-2">
                  <Link to="/login" className="flex h-11 items-center justify-center rounded-xl border border-slate-300 text-sm font-semibold text-slate-800">{L(NAV.login)}</Link>
                  <Link to={user ? `/${user.role}` : '/register'} className="flex h-11 items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white">{user ? L(NAV.dashboard) : L(NAV.start)}</Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero */}
      <div id="top" className="relative overflow-hidden bg-gradient-to-b from-brand-50/70 to-white">
        <Section className="grid items-center gap-8 pb-12 pt-8 sm:gap-10 sm:pb-14 sm:pt-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:pb-20 lg:pt-16">
          <motion.div key={lang} variants={stagger} initial="hidden" animate="show">
            <motion.p variants={heroItem} className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white px-3 py-1 text-[12px] font-medium text-brand-700 sm:text-[13px]">
              <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" /></span>
              {L(HERO.badge)}
            </motion.p>
            <motion.h1 variants={heroItem} className="mt-4 text-[32px] font-bold leading-[1.12] tracking-tight text-slate-900 sm:mt-5 sm:text-[44px] lg:text-[54px]">
              {L(HERO.title1)} <span className="text-brand-600">{L(HERO.title2)}</span>
            </motion.h1>
            <motion.p variants={heroItem} className="mt-5 max-w-xl text-[17px] leading-relaxed text-slate-600">{L(HERO.sub)}</motion.p>
            <motion.div variants={heroItem} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <PrimaryBtn to="/register">{L(HERO.cta)}</PrimaryBtn>
            </motion.div>
            <motion.button variants={heroItem} type="button" onClick={() => setVideo(true)}
              className="group mt-5 inline-flex items-center gap-3 rounded-full py-1 pr-4 text-left text-[15px] font-semibold text-slate-800">
              <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand-600 shadow-[0_6px_16px_-6px_rgba(15,23,42,0.35)] ring-1 ring-slate-200 transition-transform duration-200 group-hover:scale-105">
                <span className="absolute inset-0 animate-ping rounded-full bg-brand-200/60 [animation-duration:2.4s]" />
                <Play className="relative ml-0.5 h-4 w-4 fill-current" />
              </span>
              <span>{L(HERO.video)}<span className="block text-xs font-medium text-slate-500">{L(HERO.videoSub)}</span></span>
            </motion.button>
            <motion.ul variants={heroItem} className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">
              {HERO.ticks.map((t) => (
                <li key={t.en} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />{L(t)}</li>
              ))}
            </motion.ul>
          </motion.div>
          <HeroPhone L={L} />
        </Section>
      </div>

      {/* Facts strip — honest, no made-up numbers */}
      <div className="border-y border-slate-200/70 bg-slate-50/60">
        <Section className="grid grid-cols-2 gap-4 py-6 sm:grid-cols-4">
          {FACTS.map((f, i) => {
            const Icon = FACT_ICONS[i];
            return (
              <div key={f.en} className="flex items-center gap-2.5 text-sm font-medium text-slate-700 sm:justify-center">
                <Icon className="h-[18px] w-[18px] shrink-0 text-brand-600" /> {L(f)}
              </div>
            );
          })}
        </Section>
      </div>

      {/* Register vs Kirayanama */}
      <Section className="py-16 sm:py-20">
        <div className="grid items-end gap-8 lg:grid-cols-[1fr_0.85fr] lg:gap-12">
          <Heading kicker={L(PAIN.kicker)} title={L(PAIN.title)} sub={L(PAIN.sub)} />
          <motion.figure {...reveal} className="relative hidden overflow-hidden rounded-2xl border border-slate-200 sm:block">
            <img src="/landing-pg.jpg" alt="A clean twin-sharing PG room" loading="lazy" className="aspect-[16/8] w-full object-cover" />
            <figcaption className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {L(PAIN.photo)}
            </figcaption>
          </motion.figure>
        </div>
        <PainCompare L={L} />
      </Section>

      {/* How it works */}
      <div className="bg-slate-50/70">
        <Section id="how" className="scroll-mt-20 py-16 sm:py-20">
          <Heading kicker={L(STEPS.kicker)} title={L(STEPS.title)} sub={L(STEPS.sub)} />
          <motion.ol variants={stagger} {...inView} className="relative mt-10 grid gap-6 md:grid-cols-3 md:gap-8">
            {/* connecting line behind the step numbers (desktop) */}
            <span className="pointer-events-none absolute left-9 right-[30%] top-[18px] hidden h-px bg-brand-200 md:block" />
            {STEPS.items.map((s, i) => (
              <motion.li variants={item} key={i} className="relative flex gap-4 md:block">
                <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white ring-4 ring-slate-50">{i + 1}</span>
                <div>
                  <h3 className="text-[17px] font-semibold text-slate-900 md:mt-4">{L(s.title)}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{L(s.desc)}</p>
                </div>
              </motion.li>
            ))}
          </motion.ol>
        </Section>
      </div>

      {/* Features — real screens */}
      <Section id="features" className="scroll-mt-20 pt-16 sm:pt-20">
        <Heading kicker={L(SHOWCASE.kicker)} title={L(SHOWCASE.title)} />
        <FeatureTabs L={L} />
        <motion.p {...reveal} className="mt-14 text-sm font-semibold text-slate-500">{L(SHOWCASE.alsoTitle)}</motion.p>
        <motion.div variants={stagger} {...inView} className="mt-4 grid grid-cols-2 gap-2.5 pb-16 sm:gap-3 sm:pb-20 lg:grid-cols-3">
          {SHOWCASE.more.map((m) => {
            const Icon = MORE_ICONS[m.k];
            return (
              <motion.div variants={item} key={m.k}
                className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition sm:items-start sm:p-3.5 duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_16px_32px_-22px_rgba(15,23,42,0.3)]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors sm:h-10 sm:w-10 duration-200 group-hover:bg-brand-600 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[14px] font-semibold leading-snug text-slate-900 sm:text-[15.5px]">{L(m.title)}</h3>
                  <p className="mt-0.5 hidden text-[14px] leading-snug text-slate-600 sm:block">{L(m.desc)}</p>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </Section>

      {/* Pricing */}
      <Section id="pricing" className="scroll-mt-20 py-16 sm:py-20">
        <Heading center kicker={L(PRICE.kicker)} title={L(PRICE.title)} sub={L(PRICE.sub)} />
        <motion.div {...reveal} className="mt-8 flex justify-center">
          <div className="relative inline-flex rounded-xl border border-slate-200 bg-white p-1 text-sm font-semibold">
            {[[L(PRICE.monthly), false], [L(PRICE.yearly), true]].map(([l, v]) => (
              <button key={String(v)} onClick={() => setYearly(v)} className={`relative rounded-lg px-4 py-2 transition-colors ${yearly === v ? 'text-white' : 'text-slate-600 hover:text-slate-900'}`}>
                {yearly === v && <motion.span layoutId="billing-pill" className="absolute inset-0 rounded-lg bg-slate-900" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                <span className="relative">{l}</span>
              </button>
            ))}
          </div>
        </motion.div>
        <BedCalculator L={L} yearly={yearly} />
    <motion.div variants={stagger} {...inView} className="-mx-4 mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 pt-2 [scrollbar-width:none] sm:-mx-8 sm:gap-4 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-3 lg:items-start lg:gap-5 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
      {PRICE.plans.map((p) => <PriceTier key={p.name} plan={p} yearly={yearly} L={L} />)}
    </motion.div>
    <p className="mt-2 text-center text-xs text-slate-400 lg:hidden">← {L(PRICE.swipe)} →</p>
        <p className="mt-6 text-center text-sm text-slate-500">{L(PRICE.setup)}</p>
      </Section>

      {/* FAQ */}
      <div className="border-t border-slate-200/70 bg-slate-50/70">
        <Section id="faq" className="grid scroll-mt-20 gap-10 py-16 sm:py-20 lg:grid-cols-[0.8fr_1.2fr]">
          <Heading kicker={L(FAQ.kicker)} title={L(FAQ.title)} sub={L(FAQ.sub)} />
          <motion.div {...reveal} className="border-t border-slate-200">
            {FAQ.items.map((f) => <Faq key={f.q.en} q={L(f.q)} a={L(f.a)} />)}
          </motion.div>
        </Section>
      </div>

      {/* Find PGs — browse & compare */}
      <Section className="py-16 sm:py-20">
        <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">Browse PGs</p>
          <h2 className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[36px] dark:text-white">
            Find your next PG in minutes
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed text-slate-600 dark:text-slate-300">
            Compare PGs by rating, rent and availability. Read real resident reviews and pick the one that fits you.
          </p>
        </motion.div>

        <motion.div {...reveal} className="mt-10">
          <Link
            to="/pgs"
            className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-8 text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(29,78,137,0.8)] transition duration-200 hover:-translate-y-px hover:bg-brand-700"
          >
            Browse all PGs <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </motion.div>

        {/* Feature chips */}
        <motion.div {...reveal} className="mt-8 flex flex-wrap justify-center gap-3">
          {[
            { icon: Star, label: 'Real resident reviews' },
            { icon: BedDouble, label: 'Live bed availability' },
            { icon: Rupee, label: 'Transparent rent' },
          ].map((f) => (
            <div key={f.label} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface px-4 py-2.5 text-sm text-slate-600 dark:text-slate-300">
              <f.icon className="h-4 w-4 text-brand-500" />
              {f.label}
            </div>
          ))}
        </motion.div>
      </Section>

      {/* CTA */}
      <Section className="py-16 sm:py-20">
        <motion.div {...reveal} className="relative grid overflow-hidden rounded-3xl bg-brand-700 text-white lg:grid-cols-[1.15fr_0.85fr]">
          <div className="relative px-5 py-10 text-center sm:px-10 sm:py-14 lg:py-16 lg:pl-14 lg:text-left">
            <h2 className="mx-auto max-w-xl text-[24px] font-bold leading-tight tracking-tight sm:text-[36px] lg:mx-0">{L(CTA.title)}</h2>
            <p className="mx-auto mt-3 max-w-md text-brand-100 lg:mx-0">{L(CTA.sub)}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap lg:justify-start">
              <Link to="/register" className="group inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 font-semibold text-brand-700 transition duration-200 hover:-translate-y-px hover:bg-brand-50 sm:h-12 sm:px-6">
                {L(NAV.start)} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link to="/register" className="inline-flex h-11 items-center justify-center rounded-xl border border-white/30 px-5 font-semibold text-white transition-colors hover:bg-white/10 sm:h-12 sm:px-6">{L(CTA.start)}</Link>
              {waLink && (
                <a href={waLink} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/30 px-5 font-semibold text-white transition-colors hover:bg-white/10 sm:h-12 sm:px-6">
                  <MessageCircle className="h-4 w-4" /> {L(CTA.wa)}
                </a>
              )}
            </div>
          </div>
          <div className="relative hidden lg:block">
            <CtaStory />
            <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-brand-700 to-transparent" />
          </div>
        </motion.div>
      </Section>

      {/* Footer */}
      <footer className={`border-t border-slate-200/70 ${showBar ? 'pb-20 md:pb-0' : ''}`}>
        <Section className="flex flex-col items-center justify-between gap-4 py-6 sm:flex-row sm:py-8">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <div className="flex items-center gap-2.5">
              <LogoMark size={28} />
              <span className="font-bold tracking-tight">Kirayanama</span>
            </div>
            <p className="text-xs text-slate-400">{L(FOOT.made)}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-500">
            <a href="#pricing" className="hover:text-slate-900">{L(NAV.pricing)}</a>
            <Link to="/terms" className="hover:text-slate-900">{L(FOOT.terms)}</Link>
            <Link to="/privacy" className="hover:text-slate-900">{L(FOOT.privacy)}</Link>
            <a href="mailto:hello@kirayanama.in" className="hover:text-slate-900">{L(FOOT.contact)}</a>
          </div>
          <p className="text-sm text-slate-400">© {year} Kirayanama</p>
        </Section>
      </footer>

      <VideoModal open={video} onClose={() => setVideo(false)} L={L} />

      {/* Phone: sticky CTA after the hero */}
      <AnimatePresence>
        {showBar && !user && (
          <motion.div initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }} transition={{ duration: 0.3, ease: EASE }}
            className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              <Link to="/register" className="flex h-11 items-center justify-center rounded-xl border border-slate-300 text-sm font-semibold text-slate-800">{L(NAV.start)}</Link>
              <Link to="/register" className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-600 text-sm font-semibold text-white">{L(NAV.start)} <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop: WhatsApp chat button (only when a number is configured) */}
      {waLink && (
        <a href={waLink} target="_blank" rel="noopener noreferrer" aria-label={L(CTA.wa)}
          className="fixed bottom-6 right-6 z-40 hidden h-14 w-14 items-center justify-center rounded-full bg-[#1f8a5b] text-white shadow-[0_14px_30px_-10px_rgba(31,138,91,0.7)] transition-transform duration-200 hover:scale-105 md:flex">
          <MessageCircle className="h-6 w-6" />
        </a>
      )}
    </div>
  );
}
