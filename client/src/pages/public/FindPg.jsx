import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  MapPin, Search, X, BadgeCheck, MessageCircle, ArrowRight, ArrowUpRight, Users,
  Utensils, SlidersHorizontal, Clock, Phone, Heart, Check, Sparkles, Wifi,
  ShowerHead, Fan, Tv, ShieldCheck, BedDouble, CalendarClock, TrendingUp, ChevronDown,
} from 'lucide-react';
import { LogoMark } from '../../components/brand/Logo';
import { api } from '../../api/client';

const EASE = [0.22, 1, 0.36, 1];

/* Shared easing + reveal — same curve as the rest of the app (Landing). */
const reveal = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-40px' },
  transition: { duration: 0.45, ease: EASE },
};

/* ── Trial seed data — Haldwani campus-town PGs (food-first).
   Later this comes from the shared backend via api.get('/public/pgs'). */
const SAMPLE_PGS = [
  {
    id: 'petals', name: 'Petals Girls PG', gender: 'girls', type: 'PG',
    verified: true, availability: 'available',
    cover: 'linear-gradient(135deg,#f8c8dc 0%,#e89bc0 45%,#c974a0 100%)',
    price: 6500, deposit: 5000, notice: 15, food: 'Included', foodPrice: 0, foodRate: 4.8,
    distanceKm: 0.4, distance: '0.4 km · MBGPG', eta: '5 min walk',
    tags: ['Girls', 'Single · Double', 'Wi-Fi', '24×7 Security'],
    amenities: ['Wi-Fi', 'Power Backup', '24×7 Security', 'Laundry', 'Geyser'],
    sharing: ['Single', 'Double'],
    foodline: 'Home-style · 3 meals · veg + non-veg',
    meals: [['7–9 AM', '🍳', 'Poha, upma, tea'], ['1–2 PM', '🍛', 'Dal, sabji, roti'], ['8–9 PM', '🍲', 'Curries, rice'], ['Evening', '🥤', 'Chai, bites']],
    menu: [['🥞', 'Poha / Upma', 'breakfast', 'Included'], ['🍛', 'Dal Tadka + Sabji', 'lunch', 'Included'], ['🥙', 'Mix Veg Curry', 'dinner', 'Included'], ['🍚', 'Jeera Rice', 'dinner', 'Included']],
    reviews: [{ n: 'Anjali', s: 5, t: 'Food hamesha consistent raha, mom-like laga. MBGPG se 5 min ki walk.', d: '6 months ago' }, { n: 'Sakshi', s: 5, t: 'Single room clean hai, security theek. Food best.', d: '3 months ago' }],
    feats: ['Verified by team', 'Direct owner — no broker', 'Real photos', 'Refundable deposit'],
    owner: 'Neeru Verma', phone: '8449695600',
  },
  {
    id: 'shivalik', name: 'Shivalik Girls PG', gender: 'girls', type: 'PG',
    verified: true, availability: 'limited',
    cover: 'linear-gradient(135deg,#cfe2ff 0%,#8db4ec 45%,#5a8ad6 100%)',
    price: 5800, deposit: 4000, notice: 30, food: 'Included', foodPrice: 0, foodRate: 4.6,
    distanceKm: 0.7, distance: '0.7 km · MBGPG', eta: '8 min walk',
    tags: ['Girls', 'Triple sharing', 'Wi-Fi', 'Near coaching'],
    amenities: ['Wi-Fi', 'Power Backup', 'Parking', 'Laundry'],
    sharing: ['Triple'],
    foodline: 'Veg thali · 3 meals',
    meals: [['7–9 AM', '🍳', 'Paratha, achar'], ['1–2 PM', '🍛', 'Thal complete'], ['8–9 PM', '🍲', 'Thal complete'], ['Evening', '🥤', 'Coffee']],
    menu: [['🫓', 'Aloo / Gobi Paratha', 'breakfast', 'Included'], ['🍛', 'Rice + Dal + 2 Sabji', 'lunch', 'Included'], ['🥘', 'Mixed Veg Curry', 'dinner', 'Included']],
    reviews: [{ n: 'Sneha', s: 4, t: 'Budget friendly, thali ka food badhiya. Coaching ke liye theek hai.', d: '4 months ago' }],
    feats: ['Verified', 'Direct owner', 'Home food', 'No advance trap'],
    owner: 'Priya Joshi', phone: '9837010000',
  },
  {
    id: 'vaishnav', name: 'Vaishnav Boys PG', gender: 'boys', type: 'PG',
    verified: true, availability: 'available',
    cover: 'linear-gradient(135deg,#cfe2ff 0%,#7fa6e0 45%,#4a78c9 100%)',
    price: 4500, deposit: 3000, notice: 15, food: 'Optional', foodPrice: 80, foodRate: 4.3,
    distanceKm: 1.2, distance: '1.2 km · MBGPG', eta: '12 min walk',
    tags: ['Boys', 'Double sharing', 'Wi-Fi', 'Laundry'],
    amenities: ['Wi-Fi', 'Power Backup', 'Laundry', 'Fan'],
    sharing: ['Double'],
    foodline: 'Mess optional · non-veg available',
    meals: [['7–9 AM', '🍳', 'Idli, vada'], ['1–2 PM', '🍛', 'Non-veg thali'], ['8–9 PM', '🍲', 'Non-veg dinner'], ['Evening', '🥤', 'Tea']],
    menu: [['🥞', 'Idli + Sambar', 'breakfast', '₹30'], ['🍛', 'Chicken Biryani', 'lunch', '₹80'], ['🍗', 'Mutton Curry', 'dinner', '₹90']],
    reviews: [{ n: 'Rahul', s: 4, t: 'Mess optional hone se aazad rahna possible. Non-veg available.', d: '8 months ago' }],
    feats: ['Verified', 'Mess optional', 'Non-veg', 'Pay per meal'],
    owner: 'Ramesh Kumar', phone: '9812000001',
  },
  {
    id: 'mukhani', name: 'Mukhani Girls PG', gender: 'girls', type: 'PG',
    verified: true, availability: 'available',
    cover: 'linear-gradient(135deg,#ffe9c2 0%,#f5c065 45%,#e89e3a 100%)',
    price: 5200, deposit: 4000, notice: 30, food: 'Included', foodPrice: 0, foodRate: 4.7,
    distanceKm: 0.9, distance: '0.9 km · MBGPG', eta: '9 min walk',
    tags: ['Girls', 'Single rooms', 'Wi-Fi', 'Kumaoni food'],
    amenities: ['Wi-Fi', 'Power Backup', '24×7 Security', 'Geyser'],
    sharing: ['Single'],
    foodline: 'Kumaoni home food · 3 meals · veg',
    meals: [['7–9 AM', '🍳', 'Poha, milk'], ['1–2 PM', '🍛', 'Bhatt ki churkani'], ['8–9 PM', '🍲', 'Dal, sabji, roti'], ['Evening', '🥤', 'Khatta']],
    menu: [['🍚', 'Bhatt Ki Churkani', 'lunch', 'Included'], ['🥘', 'Khadi + Roti', 'dinner', 'Included'], ['🫓', 'Ghee Roti', 'lunch', 'Included']],
    reviews: [{ n: 'Priyanka', s: 5, t: 'Kumaoni food ghar wale jaisa. Single room badhiya.', d: '2 months ago' }],
    feats: ['Verified', 'Kumaoni home food', 'Single rooms', 'Direct owner'],
    owner: 'Saroj Devi', phone: '9412000002',
  },
  {
    id: 'coaching', name: 'Coaching Hub Boys PG', gender: 'boys', type: 'PG',
    verified: true, availability: 'available',
    cover: 'linear-gradient(135deg,#dff0d0 0%,#a3cf85 45%,#72a85e 100%)',
    price: 5000, deposit: 4000, notice: 15, food: 'Included', foodPrice: 0, foodRate: 4.5,
    distanceKm: 0.5, distance: '0.5 km · Coaching', eta: '4 min walk',
    tags: ['Boys', 'Triple sharing', 'Wi-Fi', 'Near coaching'],
    amenities: ['Wi-Fi', 'Power Backup', 'Parking', 'Fan'],
    sharing: ['Triple'],
    foodline: 'Mess · 3 meals · veg + non-veg',
    meals: [['6:30–8 AM', '🍳', 'Paratha'], ['12:30–1:30 PM', '🍛', 'Lunch'], ['7:30–8:30 PM', '🍲', 'Dinner'], ['Evening', '🥤', 'Chai']],
    menu: [['🫓', 'Paratha + Achar', 'breakfast', 'Included'], ['🍛', 'Veg Thali', 'lunch', 'Included'], ['🍗', 'Chicken Curry', 'dinner', 'Included']],
    reviews: [{ n: 'Vikas', s: 4, t: 'Coaching ke paas hone se commute kam. Mess theek hai.', d: '5 months ago' }],
    feats: ['Verified', 'Near coaching', 'Mess included', 'Direct owner'],
    owner: 'Devendra', phone: '9812000003',
  },
  {
    id: 'annapurna', name: 'Annapurna Girls PG', gender: 'girls', type: 'PG',
    verified: true, availability: 'available',
    cover: 'linear-gradient(135deg,#fcdcbb 0%,#eeb886 45%,#d99055 100%)',
    price: 6000, deposit: 5000, notice: 30, food: 'Included', foodPrice: 0, foodRate: 4.9,
    distanceKm: 0.6, distance: '0.6 km · MBGPG', eta: '6 min walk',
    tags: ['Girls', 'Single · Double', 'Wi-Fi', 'Pure veg'],
    amenities: ['Wi-Fi', 'Power Backup', '24×7 Security', 'Geyser', 'Tv'],
    sharing: ['Single', 'Double'],
    foodline: 'Pure veg home food · 3 meals',
    meals: [['7–9 AM', '🍳', 'Sabudana, poha'], ['1–2 PM', '🍛', 'Sabji thali'], ['8–9 PM', '🍲', 'Light dinner'], ['Evening', '🥤', 'Tea, snacks']],
    menu: [['🍲', 'Sabudana Khichdi', 'breakfast', 'Included'], ['🍛', 'Rice + Dal + Sabji', 'lunch', 'Included'], ['🥘', 'Palak Paneer', 'dinner', 'Included']],
    reviews: [{ n: 'Divya', s: 5, t: 'Pure veg, fresh food. Food rating highest mera.', d: '1 month ago' }],
    feats: ['Verified', 'Pure veg', 'Home food', 'Direct owner'],
    owner: 'Anita Sharma', phone: '9812000004',
  },
];

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'girls', label: 'Girls' },
  { id: 'boys', label: 'Boys' },
  { id: 'mbpg', label: 'MBGPG' },
  { id: 'coach', label: 'Coaching' },
  { id: 'food', label: 'Food' },
  { id: 'budget', label: '≤ ₹6k' },
];

const SORT_OPTIONS = [
  { id: 'featured', label: 'Featured' },
  { id: 'rent_asc', label: 'Rent ↑' },
  { id: 'rent_desc', label: 'Rent ↓' },
  { id: 'food', label: 'Food rating' },
  { id: 'distance', label: 'Distance' },
];

const AMENITY_ICONS = {
  'Wi-Fi': Wifi, 'Power Backup': ShieldCheck, '24×7 Security': ShieldCheck,
  'Laundry': ShowerHead, 'Geyser': ShowerHead, 'Parking': SlidersHorizontal,
  'Fan': Fan, 'Tv': Tv,
};

function Stars({ n, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className={`h-3.5 w-3.5 ${i <= n ? 'text-gold-500' : 'text-slate-200'}`} fill="currentColor" aria-hidden="true">
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L1.5 7.7l5.9-.9z" />
        </svg>
      ))}
    </span>
  );
}

function MealDot({ emoji }) {
  return <span className="text-base leading-none">{emoji}</span>;
}

function AvailabilityPill({ status }) {
  if (status === 'limited')
    return <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Few beds left</span>;
  if (status === 'full')
    return <span className="rounded-md bg-slate-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Full</span>;
  return null;
}

function PgCard({ p, onOpen, saved, onSave }) {
  const rev = p.reviews[0];
  const isGirls = p.gender === 'girls';
  return (
    <motion.article
      {...reveal}
      onClick={() => onOpen(p)}
      className="group cursor-pointer overflow-hidden rounded-3xl bg-white border border-slate-200/80 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-pop hover:border-brand-300"
    >
      {/* cover — deep, layered, premium */}
      <div className="relative aspect-[16/10] overflow-hidden" style={{ background: p.cover }}>
        {/* subtle decorative sheen */}
        <div className="absolute inset-0 opacity-30 mix-blend-overlay" style={{ backgroundImage: 'radial-gradient(circle at 30% 20%, rgba(255,255,255,0.6), transparent 50%)' }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent transition group-hover:from-black/50" />
        {/* top badges */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-slate-900/85 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md shadow-md">{p.type}</span>
          <span className={`rounded-lg px-2 py-1 text-[10px] font-bold backdrop-blur-md shadow-md ${isGirls ? 'bg-rose-50/95 text-rose-800' : 'bg-sky-50/95 text-sky-800'}`}>
            {p.gender === 'girls' ? 'Girls' : 'Boys'}
          </span>
        </div>
        {/* save */}
        <button
          onClick={(e) => { e.stopPropagation(); onSave(p.id); }}
          className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full shadow-md backdrop-blur-md transition-all ${saved ? 'bg-white text-brand-600' : 'bg-white/90 text-slate-700 hover:bg-white'}`}
          aria-label="Save"
        >
          <Heart size={15} className={saved ? 'fill-current' : ''} />
        </button>
        {/* verified — bottom-left, prominent */}
        {p.verified && (
          <div className="absolute bottom-3 left-3">
            <span className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-[10px] font-bold text-white shadow-lg">
              <BadgeCheck size={12} /> Verified
            </span>
          </div>
        )}
        {/* availability */}
        {p.availability !== 'available' && (
          <div className="absolute bottom-3 left-20"><AvailabilityPill status={p.availability} /></div>
        )}
      </div>

      <div className="flex flex-col p-4 sm:p-5">
        {/* location */}
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-700">
          <MapPin size={12} className="shrink-0" />
          <span className="truncate">{p.distance}</span>
        </div>

        <h3 className="mt-1.5 line-clamp-1 text-base font-extrabold text-slate-900 sm:text-lg">{p.name}</h3>

        {/* sharing + food chips */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600">
            <Users size={11} className="text-slate-400" /> {p.sharing.join(' · ')}
          </span>
          {p.food === 'Included' && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">
              <Utensils size={11} /> Food
            </span>
          )}
          {p.food === 'Optional' && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700">
              <Utensils size={11} /> Food opt.
            </span>
          )}
          {p.amenities.slice(0, 2).map((a) => {
            const Ic = AMENITY_ICONS[a];
            return (
              <span key={a} className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-500">
                {Ic ? <Ic size={11} className="text-slate-400" /> : null}
              </span>
            );
          })}
        </div>

        {/* food-first row — the differentiator, deeply prominent */}
        <div className="mt-3.5 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 p-3.5 text-white shadow-card">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/15 backdrop-blur-sm">
            <Utensils size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{p.foodline}</div>
            <div className="flex items-center gap-1 text-[11px] font-medium text-white/75">
              <Clock size={11} /> {p.eta} · {p.meals.length} meals
            </div>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-1">
              <span className="text-lg font-extrabold">★ {p.foodRate}</span>
            </div>
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-white/70">food</div>
          </div>
        </div>

        {rev && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 p-3">
            <Stars n={rev.s} className="mt-0.5 shrink-0" />
            <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500">“{rev.t}”</p>
          </div>
        )}

        {/* footer price + CTA */}
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">From</div>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-extrabold text-slate-900">₹{p.price.toLocaleString('en-IN')}</span>
              <span className="text-[11px] font-medium text-slate-400">/ mo</span>
            </div>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); onOpen(p); }}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-card transition group-hover:bg-brand-600"
          >
            Details <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
    </motion.article>
  );
}

export default function FindPg() {
  const rm = useReducedMotion();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('all');
  const [sort, setSort] = useState('featured');
  const [open, setOpen] = useState(null);
  const [saved, setSaved] = useState({});
  const [showSort, setShowSort] = useState(false);
  const [pgs, setPgs] = useState(SAMPLE_PGS); // fallback; overwritten by API
  const [loading, setLoading] = useState(true);

  // Fetch real PG listings from the shared Kirayanama backend.
  // Falls back to sample data if the backend is unavailable.
  useEffect(() => {
    let cancelled = false;
    api
      .get('/public/pgs')
      .then(({ data }) => {
        if (cancelled || !data?.data || !data.data.length) return;
        setPgs(data.data);
      })
      .catch(() => {
        /* keep sample data */
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    let list = pgs.filter((p) => {
      if (active === 'girls') return p.gender === 'girls';
      if (active === 'boys') return p.gender === 'boys';
      if (active === 'mbpg') return /MBGPG/.test(p.distance);
      if (active === 'coach') return /Coaching/.test(p.distance);
      if (active === 'food') return p.food === 'Included';
      if (active === 'budget') return p.price <= 6000;
      if (query) {
        const q = query.toLowerCase();
        return p.name.toLowerCase().includes(q) || p.tags.join(' ').toLowerCase().includes(q) || p.foodline.toLowerCase().includes(q) || p.distance.toLowerCase().includes(q);
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      switch (sort) {
        case 'rent_asc': return a.price - b.price;
        case 'rent_desc': return b.price - a.price;
        case 'food': return b.foodRate - a.foodRate;
        case 'distance': return a.distanceKm - b.distanceKm;
        default: {
          // Featured: verified first, then higher food rating.
          if (a.verified !== b.verified) return a.verified ? -1 : 1;
          return b.foodRate - a.foodRate;
        }
      }
    });
    return list;
  }, [active, query, sort]);

  const onSave = (id) => setSaved((s) => ({ ...s, [id]: !s[id] }));

  return (
    /* Mobile: full-screen app. Tablet/Desktop: wide, centered, multi-column. */
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto flex w-full max-w-5xl flex-col bg-white lg:min-h-screen lg:rounded-3xl lg:border lg:border-slate-200 lg:shadow-pop">

        {/* ── Header ─────────────────────────────────────────── */}
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-lg">
          <div className="mx-auto flex items-center justify-between px-4 py-3 sm:px-6">
            <Link to="/" className="flex items-center gap-2.5">
              <LogoMark size={34} />
              <div className="leading-tight">
                <div className="text-sm font-bold text-slate-900">Kirayanama</div>
                <div className="text-[10px] font-medium text-slate-400">Find PG · Haldwani</div>
              </div>
            </Link>
            <button className="relative grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-600 ring-1 ring-slate-200 transition hover:text-brand-600">
              <MessageCircle size={18} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gold-500 ring-2 ring-white" />
            </button>
          </div>
        </header>

        <main className="flex-1">
          {/* ── Hero ─────────────────────────────────────────── */}
          <section className="relative overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-brand-600 text-white">
            {/* layered decorative glow */}
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-gold-500/25 blur-3xl" />
            <div className="pointer-events-none absolute right-1/3 top-10 h-32 w-32 rounded-full bg-emerald-400/10 blur-2xl" />
            <div className="relative px-4 pb-9 pt-8 sm:px-6 sm:pb-11 sm:pt-10">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md ring-1 ring-white/20">
                <MapPin size={13} /> Haldwani cluster · Kumaon
              </div>
              <h1 className="mt-3 text-[26px] font-extrabold leading-[1.15] tracking-tight sm:text-4xl">
                PG dhundo, food pehle
              </h1>
              <p className="mt-2 text-sm text-white/85 sm:text-base">Verified campus-town PGs — food, prices & real reviews.</p>

              <div className="mt-6 flex items-center gap-2 rounded-2xl bg-white px-4 py-3.5 shadow-pop sm:max-w-lg sm:px-5">
                <Search size={18} className="text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="College, coaching ya area likho…"
                  className="w-full bg-none text-sm text-slate-900 outline-none placeholder:text-slate-300 sm:text-base"
                />
                {query && (
                  <button onClick={() => setQuery('')} className="text-slate-300 hover:text-slate-500">
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* ── Cluster banner ──────────────────────────────── */}
          <div className="px-4 sm:px-6">
            <div className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-slate-200/80 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-50 to-emerald-50 text-brand-600 ring-1 ring-brand-100">
                    <MapPin size={20} />
                  </div>
                  <div className="leading-tight">
                    <div className="text-sm font-extrabold text-slate-900">Haldwani · Campus Town</div>
                    <div className="text-[11px] font-medium text-slate-400">Kumaon gateway · MBGPG hub</div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                  <BadgeCheck size={12} /> {pgs.length} verified
                </span>
              </div>
              <div className="mt-3.5 flex flex-wrap gap-2">
                {['Haldwani', 'Nainital', 'Rudrapur', 'Kashipur', '+ aage'].map((tn, i) => (
                  <span
                    key={tn}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                      i === 0 ? 'bg-brand-600 text-white shadow-card' : 'bg-slate-50 text-slate-600 ring-1 ring-slate-200'
                    }`}
                  >{tn}</span>
                ))}
              </div>
            </div>
          </div>

          {/* ── Filters + Sort bar ─────────────────────────── */}
          <div className="px-4 pt-5 sm:px-6">
            <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setActive(f.id)}
                  className={`flex shrink-0 items-center rounded-full border px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
                    active === f.id
                      ? 'border-brand-600 bg-brand-600 text-white shadow-card'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700'
                  }`}
                >{f.label}</button>
              ))}
            </div>

            {/* sort dropdown */}
            <div className="relative mt-2">
              <button
                onClick={() => setShowSort((s) => !s)}
                className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 shadow-card sm:w-56"
              >
                <span className="flex items-center gap-1.5"><TrendingUp size={14} className="text-brand-600" /> Sort: {SORT_OPTIONS.find((o) => o.id === sort)?.label}</span>
                <ChevronDown size={14} className={`text-slate-400 transition ${showSort ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence>
                {showSort && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: EASE }}
                    className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl bg-white shadow-pop ring-1 ring-slate-200 sm:w-56"
                  >
                    {SORT_OPTIONS.map((o) => (
                      <button
                        key={o.id}
                        onClick={() => { setSort(o.id); setShowSort(false); }}
                        className={`flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold transition ${
                          sort === o.id ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {o.label}
                        {sort === o.id && <Check size={14} />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ── Listing count ────────────────────────────────── */}
          <div className="mt-4 flex items-center justify-between px-4 sm:px-6">
            <h2 className="text-sm font-bold text-slate-900">Verified PGs · Haldwani</h2>
            <span className="flex items-center gap-1 text-xs text-slate-400">
              <SlidersHorizontal size={12} /> {filtered.length} listings
            </span>
          </div>

          {/* ── Listings: 1 col phone, 2 col ≥520px (preview-friendly) ─ */}
          <motion.div layout className="mt-3 px-4 pb-10 sm:px-6">
            <div className="grid grid-cols-1 gap-4 min-[440px]:grid-cols-2">
              <AnimatePresence mode="popLayout">
                {filtered.map((p) => (
                  <PgCard key={p.id} p={p} onOpen={setOpen} saved={saved[p.id]} onSave={onSave} />
                ))}
              </AnimatePresence>
            </div>
            {filtered.length === 0 && (
              <div className="py-16 text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-slate-50 text-slate-300 ring-1 ring-slate-200">
                  <Search size={28} />
                </div>
                <p className="mt-4 text-sm font-semibold text-slate-600">Koi PG nahi mila</p>
                <p className="mt-1 text-xs text-slate-400">Filter badlo ya search word change karo.</p>
                <button
                  onClick={() => { setActive('all'); setQuery(''); }}
                  className="mt-4 rounded-xl bg-brand-600 px-5 py-2 text-xs font-bold text-white"
                >Reset karo</button>
              </div>
            )}
          </motion.div>

          {/* ── Trust strip ─────────────────────────────────── */}
          <div className="px-4 pb-10 sm:px-6">
            <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-brand-800 p-5 text-white shadow-soft sm:p-6">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-gold-400" />
                <h3 className="text-sm font-extrabold">Kirayanama kyun trusted hai?</h3>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2.5 text-center sm:max-w-md sm:mx-auto">
                {[
                  ['Verified', 'BadgeCheck'],
                  ['No broker', 'Check'],
                  ['Real reviews', 'Users'],
                ].map(([label, icon]) => {
                  const Ic = { BadgeCheck, Check, Users }[icon];
                  return (
                    <div key={label} className="rounded-2xl bg-white/10 p-3 backdrop-blur-md ring-1 ring-white/15">
                      <Ic size={20} className="mx-auto text-gold-400" />
                      <div className="mt-1.5 text-[11px] font-bold">{label}</div>
                    </div>
                  );
                })}
              </div>
            </div>
            <p className="mt-4 text-center text-[11px] font-medium text-slate-400">
              Kirayanama discovery · linked to PG data · Haldwani → aage ke towns
            </p>
          </div>
        </main>

        {/* ── Detail sheet ─────────────────────────────────── */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(null)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-sm sm:items-center"
            >
              <motion.div
                initial={rm ? false : { y: 48, opacity: 0.4 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 48, opacity: 0 }}
                transition={{ duration: 0.3, ease: EASE }}
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-pop sm:rounded-3xl"
              >
                {/* sheet handle */}
                <div className="flex justify-center pt-3">
                  <span className="h-1.5 w-10 rounded-full bg-slate-200" />
                </div>

                {/* cover */}
                <div className="relative aspect-[16/9] overflow-hidden" style={{ background: open.cover }}>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                  <button onClick={() => setOpen(null)} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-slate-700 shadow-card">
                    <X size={18} />
                  </button>
                  <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-slate-900/80 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">{open.type}</span>
                    <span className={`rounded-lg px-2 py-1 text-[10px] font-bold backdrop-blur-sm ${open.gender === 'girls' ? 'bg-rose-50/95 text-rose-800' : 'bg-sky-50/95 text-sky-800'}`}>
                      {open.gender === 'girls' ? 'Girls' : 'Boys'}
                    </span>
                    {open.verified && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-brand-600/95 px-2 py-1 text-[10px] font-bold text-white shadow-sm backdrop-blur-sm">
                        <BadgeCheck size={11} /> Verified
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm">
                    <MapPin size={11} /> {open.distance}
                  </div>
                  {open.availability !== 'available' && (
                    <div className="absolute bottom-3 left-16"><AvailabilityPill status={open.availability} /></div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-5">
                  {/* title + price */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-extrabold text-slate-900">{open.name}</h2>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <Clock size={12} /> {open.eta} · {open.distance}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-emerald-700">
                        <span className="text-lg font-extrabold">★ {open.foodRate}</span>
                        <span className="ml-1 text-[11px] font-medium text-slate-400">food</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {open.tags.map((t) => (
                      <span key={t} className="rounded-lg bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">{t}</span>
                    ))}
                  </div>

                  {/* food-first highlight */}
                  <div className="mt-4 flex items-center gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 shadow-card">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
                      <Utensils size={20} />
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-bold text-slate-900">{open.foodline}</div>
                      <div className="text-[11px] text-slate-400">{open.meals.length} meals · daily</div>
                    </div>
                    <Stars n={Math.round(open.foodRate)} />
                  </div>

                  {/* transparent rent breakdown */}
                  <Section title="Rent breakdown" icon={CalendarClock}>
                    <div className="overflow-hidden rounded-xl bg-white shadow-card ring-1 ring-slate-200">
                      <RentRow label="Monthly rent" value={`₹${open.price.toLocaleString('en-IN')}`} />
                      <RentRow label="Food" value={open.food === 'Included' ? 'Included' : `₹${open.foodPrice}/meal`} muted={open.food === 'Included'} />
                      <RentRow label="Security deposit" value={`₹${open.deposit.toLocaleString('en-IN')}`} muted />
                      <RentRow label="Notice period" value={`${open.notice} days`} muted />
                      <div className="flex items-center justify-between bg-brand-50 px-4 py-3">
                        <span className="text-xs font-bold text-slate-700">First month approx.</span>
                        <span className="text-sm font-extrabold text-brand-700">
                          ₹{(open.price + open.deposit).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </Section>

                  {/* meals & timing */}
                  <Section title="Meals & timing" icon={Clock}>
                    <div className="grid grid-cols-2 gap-2">
                      {open.meals.map((m) => (
                        <div key={m[0]} className="rounded-xl bg-white p-3 ring-1 ring-slate-200 shadow-card">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-700">
                            <MealDot emoji={m[1]} /> {m[0]}
                          </div>
                          <div className="mt-1 text-xs font-medium text-slate-800">{m[2]}</div>
                        </div>
                      ))}
                    </div>
                  </Section>

                  {/* food menu */}
                  <Section title="Food menu · sample" icon={Utensils}>
                    <div className="overflow-hidden rounded-xl bg-white shadow-card ring-1 ring-slate-200">
                      {open.menu.map((m, i) => (
                        <div key={i} className={`flex items-center gap-3 p-3 ${i > 0 ? 'border-t border-slate-100' : ''}`}>
                          <div className="grid h-9 w-9 place-items-center rounded-lg bg-slate-50 text-base">{m[0]}</div>
                          <div className="flex-1">
                            <div className="text-sm font-medium text-slate-800">{m[1]}</div>
                            <div className="text-[11px] text-slate-400">{m[2]}</div>
                          </div>
                          <div className={`text-xs font-bold ${m[3].startsWith('₹') ? 'text-brand-700' : 'text-emerald-700'}`}>{m[3]}</div>
                        </div>
                      ))}
                    </div>
                  </Section>

                  {/* amenities */}
                  <Section title="Amenities" icon={Wifi}>
                    <div className="grid grid-cols-3 gap-2">
                      {open.amenities.map((a) => {
                        const Ic = AMENITY_ICONS[a];
                        return (
                          <div key={a} className="flex flex-col items-center gap-1 rounded-xl bg-white p-2.5 ring-1 ring-slate-200 shadow-card">
                            {Ic ? <Ic size={16} className="text-brand-600" /> : <Check size={16} className="text-brand-600" />}
                            <span className="text-[10px] font-semibold text-slate-600">{a}</span>
                          </div>
                        );
                      })}
                    </div>
                  </Section>

                  {/* reviews */}
                  <Section title="Resident reviews" icon={Users}>
                    <div className="flex flex-col gap-2">
                      {open.reviews.map((r, i) => (
                        <div key={i} className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200 shadow-card">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{r.n[0]}</div>
                              <b className="text-xs">{r.n}</b>
                            </div>
                            <Stars n={r.s} />
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-slate-600">{r.t}</p>
                          <div className="mt-1.5 text-[10px] text-slate-400">{r.d}</div>
                        </div>
                      ))}
                    </div>
                  </Section>

                  {/* why + owner */}
                  <Section title="Why this PG" icon={Sparkles}>
                    <div className="flex flex-wrap gap-2">
                      {open.feats.map((f) => (
                        <span key={f} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700">
                          <Check size={12} /> {f}
                        </span>
                      ))}
                    </div>
                  </Section>

                  <Section title="Owner · direct contact" icon={Phone}>
                    <div className="flex items-center gap-3 rounded-xl bg-white p-3.5 ring-1 ring-slate-200 shadow-card">
                      <div className="grid h-11 w-11 place-items-center rounded-full bg-brand-600 font-bold text-white">{open.owner[0]}</div>
                      <div className="flex-1">
                        <b className="text-sm">{open.owner}</b>
                        <div className="text-xs text-slate-500">{open.phone}</div>
                      </div>
                      <a href={`tel:${open.phone}`} className="rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-brand-700">
                        Call
                      </a>
                    </div>
                  </Section>
                  <div className="h-2" />
                </div>

                {/* sticky CTAs */}
                <div className="flex gap-2 border-t border-slate-200 bg-white p-3 pb-6">
                  <button className="flex-1 rounded-xl bg-slate-50 py-3 text-sm font-bold text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-100">
                    💬 Chat
                  </button>
                  <button className="flex-[1.4] rounded-xl bg-brand-600 py-3 text-sm font-bold text-white shadow-card transition hover:bg-brand-700">
                    Visit · Enquiry <ArrowRight size={15} className="ml-1 inline" />
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function RentRow({ label, value, muted }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <span className={`text-xs font-bold ${muted ? 'text-slate-500' : 'text-slate-900'}`}>{value}</span>
    </div>
  );
}

function Section({ title, icon: Icon, children }) {
  return (
    <div className="mt-5">
      <h4 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-900">
        <span className="grid h-6 w-6 place-items-center rounded-lg bg-brand-50 text-brand-600">
          <Icon size={13} />
        </span>
        {title}
      </h4>
      {children}
    </div>
  );
}
