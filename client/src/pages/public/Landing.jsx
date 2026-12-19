import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight, Check, Menu, X, Plus, Sun, IndianRupee, MessageCircle, BedDouble,
  Smartphone, ClipboardList, BadgeCheck, Languages, Timer, Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LogoMark } from '../../components/brand/Logo';
import { warmUp } from '../../api/client';

/* One easing curve for the whole site — quick start, soft landing. */
const EASE = [0.22, 1, 0.36, 1];
const reveal = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5, ease: EASE },
};
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } } };

const FACTS = [
  { icon: Wallet, text: '0% fee on UPI rent' },
  { icon: Timer, text: 'Ready in 10 minutes' },
  { icon: Smartphone, text: 'Works on any phone' },
  { icon: Languages, text: 'Hindi & English' },
];

const STEPS = [
  { n: '1', title: 'Add rooms and tenants', desc: 'Add all your rooms in one go. Each tenant gets a login on their own mobile number — no email needed.' },
  { n: '2', title: 'Make bills in one tap', desc: 'Rent and electricity for every tenant, every month. A WhatsApp reminder with a pay link goes out with it.' },
  { n: '3', title: 'Get paid by UPI', desc: 'Tenants pay with GPay, PhonePe or Paytm straight to your account. You see the UTR and tap “Received”.' },
];

const FEATURES = [
  { icon: Sun, title: 'Today screen', desc: 'Every morning: who paid, who is late, which payments to confirm and which beds are empty.' },
  { icon: IndianRupee, title: 'Rent direct to you', desc: 'Money goes to your own UPI ID. No gateway, no commission, no waiting for settlements.' },
  { icon: MessageCircle, title: 'WhatsApp reminders', desc: 'Polite reminders and receipts in one tap — no more typing the same message 30 times.' },
  { icon: BedDouble, title: 'Beds and enquiries', desc: 'See every room and bed at a glance. A QR on your gate brings new enquiries straight to the app.' },
  { icon: Smartphone, title: 'App for tenants', desc: 'Tenants see their rent, pay, download receipts, raise complaints and check the mess menu.' },
  { icon: ClipboardList, title: 'Expenses and reports', desc: 'Note down bills and salaries. See your real monthly profit without a calculator.' },
];

const FAQS = [
  { q: 'Is it good for a small PG?', a: 'Yes. It works the same for a 10-bed PG or a 200-bed hostel. Start with the Chhota PG plan and move up only if you grow.' },
  { q: 'How does rent payment work?', a: 'Tenants pay by UPI straight to your UPI ID — there is no payment gateway and no fee. They enter the UTR number, you check your bank app and tap “Received”. Cash can be marked too.' },
  { q: 'Do my tenants need an email?', a: 'No. Their mobile number is their login. The app makes a simple password and gives you a ready WhatsApp welcome message to send.' },
  { q: 'I am not good with computers. Can I use it?', a: 'Yes — it is made for the phone and has a simple mode with just five buttons. If you like, we enter your rooms and tenants for you (one-time ₹999).' },
  { q: 'Is my data safe?', a: 'Each PG’s data is private and only you and your staff can see it. Logins are secure, and the data is always yours.' },
  { q: 'What happens after 30 days?', a: 'You choose a plan from ₹299 a month and pay by UPI. Nothing is charged automatically and no card is needed.' },
];

const PLANS = [
  { name: 'Chhota PG', m: 299, y: 2999, blurb: 'Up to 30 beds — right for most PGs.', cta: 'Start free',
    features: ['Today screen', 'UPI rent direct to you', 'WhatsApp reminders & receipts', 'Beds, tenants & expenses', 'Hindi & English'] },
  { name: 'Bada PG', m: 499, y: 4999, blurb: 'Up to 80 beds, or 2 PGs.', popular: true, cta: 'Start free',
    features: ['Everything in Chhota PG', 'Mess menu & complaints', 'Deposit & move-out', 'Police verification list', 'Staff login', 'Phone support'] },
  { name: 'PG Group', m: 999, y: 9999, blurb: 'Many PGs or a big hostel.', cta: 'Talk to us',
    features: ['Everything in Bada PG', 'Unlimited beds & PGs', 'Reports & profit/loss', 'Agreements & e-sign', 'Priority support'] },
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
    <Link to={to} className={`group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(29,78,137,0.8)] transition-all duration-200 hover:-translate-y-px hover:bg-brand-700 active:translate-y-0 ${className}`}>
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

/* The hero visual: our real Today screen inside a phone, with one live
   "payment received" note popping in — the moment the product is about. */
function HeroPhone() {
  return (
    <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[320px]">
      <div className="pointer-events-none absolute -inset-10 -z-10 rounded-full bg-brand-100/70 blur-3xl" />
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.15, ease: EASE }}
      >
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
          className="rounded-[2.4rem] bg-slate-900 p-2.5 shadow-[0_40px_80px_-30px_rgba(15,23,42,0.55)]"
        >
          <div className="relative overflow-hidden rounded-[1.9rem] bg-white">
            <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-slate-900" />
            <img src="/shot-today.jpg" alt="Kirayanama Today screen on a phone" className="block aspect-[390/780] w-full object-cover object-top" />
          </div>
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 24, scale: 0.96 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={{ duration: 0.5, delay: 1.1, ease: EASE }}
        className="absolute -right-4 top-24 w-[210px] rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.35)] sm:-right-16"
      >
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <BadgeCheck className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-slate-900">₹5,500 received</p>
            <p className="text-xs text-slate-500">Sakshi · Room 103 · UPI</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -24, scale: 0.96 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={{ duration: 0.5, delay: 1.5, ease: EASE }}
        className="absolute -left-4 bottom-20 w-[190px] rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.35)] sm:-left-16"
      >
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-50 text-green-600">
            <MessageCircle className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-slate-900">3 reminders sent</p>
            <p className="text-xs text-slate-500">on WhatsApp, in one tap</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function PriceTier({ plan, yearly }) {
  const { name, m, y, blurb, features, popular, cta } = plan;
  return (
    <motion.div variants={item}
      className={`relative flex flex-col rounded-2xl p-6 sm:p-7 ${popular ? 'bg-brand-600 text-white shadow-[0_30px_60px_-30px_rgba(29,78,137,0.9)]' : 'border border-slate-200 bg-white text-slate-900'}`}>
      {popular && <span className="absolute -top-3 left-6 rounded-full bg-gold-500 px-3 py-1 text-xs font-semibold text-slate-900">Most popular</span>}
      <p className={`text-[15px] font-semibold ${popular ? 'text-brand-100' : 'text-slate-600'}`}>{name}</p>
      <div className="mt-3 flex items-end gap-1.5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={yearly ? 'y' : 'm'}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}
            className="text-[40px] font-bold leading-none tracking-tight tabular-nums">
            ₹{(yearly ? y : m).toLocaleString('en-IN')}
          </motion.span>
        </AnimatePresence>
        <span className={`mb-1 text-sm ${popular ? 'text-brand-100' : 'text-slate-500'}`}>{yearly ? '/ year' : '/ month'}</span>
      </div>
      <p className={`mt-2 text-sm ${popular ? 'text-brand-100' : 'text-slate-500'}`}>{blurb}</p>
      <Link to="/register"
        className={`mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors duration-200 ${popular ? 'bg-white text-brand-700 hover:bg-brand-50' : 'bg-slate-900 text-white hover:bg-slate-800'}`}>
        {cta} <ArrowRight className="h-4 w-4" />
      </Link>
      <ul className="mt-6 space-y-2.5">
        {features.map((f) => (
          <li key={f} className={`flex items-start gap-2.5 text-sm ${popular ? 'text-white/90' : 'text-slate-600'}`}>
            <Check className={`mt-0.5 h-4 w-4 shrink-0 ${popular ? 'text-gold-400' : 'text-brand-600'}`} strokeWidth={2.5} /> {f}
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

function Faq({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-200">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex w-full items-center justify-between gap-6 py-5 text-left">
        <span className="text-[16px] font-semibold text-slate-900">{q}</span>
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
  const [mobileNav, setMobileNav] = useState(false);
  const [yearly, setYearly] = useState(false);
  const year = new Date().getFullYear();
  // Wake the server and pre-download the login / signup pages while the
  // visitor reads — so "Log in" and "Start free" open instantly.
  useEffect(() => {
    warmUp();
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
    idle(() => { import('./Login.jsx'); import('./Register.jsx'); import('./Demo.jsx'); });
  }, []);
  const navLinks = [['How it works', '#how'], ['Features', '#features'], ['Pricing', '#pricing'], ['FAQ', '#faq']];

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-brand-100">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a href="#top" className="flex items-center gap-2.5">
            <LogoMark size={32} />
            <span className="text-[17px] font-bold tracking-tight">Kirayanama</span>
          </a>
          <nav className="hidden items-center gap-7 md:flex">
            {navLinks.map(([l, h]) => (
              <a key={h} href={h} className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900">{l}</a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <Link to={`/${user.role}`} className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700">Open dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold text-slate-700 transition-colors hover:text-slate-900">Log in</Link>
                <Link to="/register" className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700">Start free</Link>
              </>
            )}
          </div>
          <button className="-mr-2 p-2 text-slate-700 md:hidden" onClick={() => setMobileNav((o) => !o)} aria-label="Menu">
            {mobileNav ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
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
                  <Link to="/login" className="flex h-11 items-center justify-center rounded-xl border border-slate-300 text-sm font-semibold text-slate-800">Log in</Link>
                  <Link to={user ? `/${user.role}` : '/register'} className="flex h-11 items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white">{user ? 'Dashboard' : 'Start free'}</Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero */}
      <div id="top" className="relative overflow-hidden bg-gradient-to-b from-brand-50/70 to-white">
        <Section className="grid items-center gap-14 pb-16 pt-12 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:pb-24 lg:pt-20">
          <motion.div variants={stagger} initial="hidden" animate="show">
            <motion.p variants={item} className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white px-3 py-1 text-[13px] font-medium text-brand-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> For PG &amp; hostel owners
            </motion.p>
            <motion.h1 variants={item} className="mt-5 text-[38px] font-bold leading-[1.08] tracking-tight text-slate-900 sm:text-[54px]">
              Rent, rooms and tenants. <span className="text-brand-600">All on your phone.</span>
            </motion.h1>
            <motion.p variants={item} className="mt-5 max-w-xl text-[17px] leading-relaxed text-slate-600">
              Put away the rent register. Make bills in one tap, let tenants pay by UPI straight to your
              account, and see who has paid — every morning, on one screen.
            </motion.p>
            <motion.div variants={item} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <PrimaryBtn to="/register">Start free for 30 days</PrimaryBtn>
              <SecondaryBtn to="/demo">Try the live demo</SecondaryBtn>
            </motion.div>
            <motion.ul variants={item} className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">
              {['No card needed', 'Set up in 10 minutes', 'Cancel anytime'].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />{t}</li>
              ))}
            </motion.ul>
          </motion.div>
          <HeroPhone />
        </Section>
      </div>

      {/* Facts strip — honest, no made-up numbers */}
      <div className="border-y border-slate-200/70 bg-slate-50/60">
        <Section className="grid grid-cols-2 gap-4 py-6 sm:grid-cols-4">
          {FACTS.map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-2.5 text-sm font-medium text-slate-700 sm:justify-center">
              <Icon className="h-[18px] w-[18px] text-brand-600" /> {text}
            </div>
          ))}
        </Section>
      </div>

      {/* How it works */}
      <Section id="how" className="scroll-mt-20 py-20 sm:py-24">
        <Heading kicker="How it works" title="Your whole month, in three steps" sub="No training needed. If you can use WhatsApp, you can use Kirayanama." />
        <motion.div variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="mt-12 grid gap-5 md:grid-cols-3">
          {STEPS.map((s) => (
            <motion.div variants={item} key={s.n} className="rounded-2xl border border-slate-200 bg-white p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{s.n}</span>
              <h3 className="mt-4 text-[17px] font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{s.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </Section>

      {/* Features */}
      <div className="bg-slate-50/70">
        <Section id="features" className="scroll-mt-20 py-20 sm:py-24">
          <Heading kicker="Features" title="Everything a PG needs. Nothing it doesn’t." />
          <motion.div variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <motion.div variants={item} key={title}
                className="group flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:block sm:p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_16px_32px_-20px_rgba(15,23,42,0.3)]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors duration-200 group-hover:bg-brand-600 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[17px] font-semibold text-slate-900 sm:mt-4">{title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600 sm:mt-2">{desc}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </Section>
      </div>

      {/* Product shot */}
      <Section className="py-20 sm:py-24">
        <Heading center kicker="See it" title="Your PG, at a glance" sub="This is the real app, with sample data. Open the demo and click around — nothing you do there is saved." />
        <motion.div initial={{ opacity: 0, y: 30, scale: 0.98 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: EASE }}
          className="mt-12 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 p-2 shadow-[0_40px_80px_-40px_rgba(15,23,42,0.45)] sm:p-3">
          <div className="mb-2 flex items-center gap-1.5 px-2 sm:mb-3">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /><span className="h-2.5 w-2.5 rounded-full bg-slate-300" /><span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          </div>
          <img src="/shot-desktop.jpg" alt="Kirayanama owner dashboard" loading="lazy" className="block w-full rounded-xl border border-slate-200" />
        </motion.div>
        <div className="mt-8 text-center">
          <SecondaryBtn to="/demo">Open the live demo</SecondaryBtn>
        </div>
      </Section>

      {/* Pricing */}
      <div className="border-y border-slate-200/70 bg-slate-50/70">
        <Section id="pricing" className="scroll-mt-20 py-20 sm:py-24">
          <Heading center kicker="Pricing" title="Less than a chai-samosa a day"
            sub="First 30 days free. UPI rent goes straight to your account — we never take a cut." />
          <motion.div {...reveal} className="mt-8 flex justify-center">
            <div className="relative inline-flex rounded-xl border border-slate-200 bg-white p-1 text-sm font-semibold">
              {[['Monthly', false], ['Yearly · 2 months free', true]].map(([l, v]) => (
                <button key={l} onClick={() => setYearly(v)} className={`relative rounded-lg px-4 py-2 transition-colors ${yearly === v ? 'text-white' : 'text-slate-600 hover:text-slate-900'}`}>
                  {yearly === v && <motion.span layoutId="billing-pill" className="absolute inset-0 rounded-lg bg-slate-900" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                  <span className="relative">{l}</span>
                </button>
              ))}
            </div>
          </motion.div>
          <motion.div variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="mt-10 grid items-start gap-5 lg:grid-cols-3">
            {PLANS.map((p) => <PriceTier key={p.name} plan={p} yearly={yearly} />)}
          </motion.div>
          <p className="mt-8 text-center text-sm text-slate-500">Want us to set it up? We enter all your rooms and tenants for a one-time ₹999.</p>
        </Section>
      </div>

      {/* FAQ */}
      <Section id="faq" className="grid scroll-mt-20 gap-10 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr]">
        <Heading kicker="FAQ" title="Questions owners ask us" sub="Still unsure? Open the demo — it takes one tap and no signup." />
        <motion.div {...reveal} className="border-t border-slate-200">
          {FAQS.map((f) => <Faq key={f.q} {...f} />)}
        </motion.div>
      </Section>

      {/* CTA */}
      <Section className="pb-20 sm:pb-24">
        <motion.div {...reveal} className="relative overflow-hidden rounded-3xl bg-brand-700 px-6 py-14 text-center text-white sm:py-16">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-brand-400/30 blur-3xl" />
          <div className="relative">
            <h2 className="mx-auto max-w-xl text-[28px] font-bold leading-tight tracking-tight sm:text-[36px]">Start this month’s rent on Kirayanama</h2>
            <p className="mx-auto mt-3 max-w-md text-brand-100">30 days free. Set up in 10 minutes. Your tenants will thank you.</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/register" className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 font-semibold text-brand-700 transition-all duration-200 hover:-translate-y-px hover:bg-brand-50">
                Start free <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link to="/demo" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/30 px-6 font-semibold text-white transition-colors hover:bg-white/10">Try the demo</Link>
            </div>
          </div>
        </motion.div>
      </Section>

      {/* Footer */}
      <footer className="border-t border-slate-200/70">
        <Section className="flex flex-col items-center justify-between gap-5 py-8 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <LogoMark size={28} />
            <span className="font-bold tracking-tight">Kirayanama</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-500">
            <a href="#pricing" className="hover:text-slate-900">Pricing</a>
            <Link to="/demo" className="hover:text-slate-900">Demo</Link>
            <Link to="/terms" className="hover:text-slate-900">Terms</Link>
            <Link to="/privacy" className="hover:text-slate-900">Privacy</Link>
            <a href="mailto:hello@kirayanama.in" className="hover:text-slate-900">Contact</a>
          </div>
          <p className="text-sm text-slate-400">© {year} Kirayanama</p>
        </Section>
      </footer>
    </div>
  );
}
