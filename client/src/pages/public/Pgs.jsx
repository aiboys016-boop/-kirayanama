import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Star, MapPin, BedDouble, IndianRupee, ArrowRight, Search, SlidersHorizontal,
  Home, ShieldCheck, Clock,
} from 'lucide-react';
import { api, errMsg } from '../../api/client';
import { LogoMark } from '../../components/brand/Logo';
import { useLang } from '../../lib/i18n.jsx';

const EASE = [0.22, 1, 0.36, 1];

export default function Pgs() {
  const [pgs, setPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sort, setSort] = useState('rating');
  const [search, setSearch] = useState('');
  const { t } = useLang();

  useEffect(() => {
    api.get('/public/pgs')
      .then(({ data }) => setPgs(data.data.pgs))
      .catch((e) => setError(errMsg(e, 'Could not load PGs')))
      .finally(() => setLoading(false));
  }, []);

  let filtered = pgs;
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter((p) => p.name?.toLowerCase().includes(q));
  }
  if (sort === 'rating') filtered = [...filtered].sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0));
  else if (sort === 'rent_low') filtered = [...filtered].sort((a, b) => (a.rentFrom || 999999) - (b.rentFrom || 999999));
  else if (sort === 'free_beds') filtered = [...filtered].sort((a, b) => b.freeBeds - a.freeBeds);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/70 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <LogoMark className="h-8 w-8" />
            <span className="text-lg font-bold text-slate-900 dark:text-white">Kirayanama</span>
          </Link>
          <Link to="/" className="text-sm text-slate-500 hover:text-brand-600 dark:hover:text-brand-400">
            {t?.backHome || '← Home'}
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8 py-10 sm:py-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="mx-auto max-w-2xl"
        >
          <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">{t?.pgs || 'Browse PGs'}</p>
          <h1 className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[36px] dark:text-white">
            {t?.findYourPg || 'Find your perfect PG'}
          </h1>
          <p className="mt-3 text-[16px] leading-relaxed text-slate-600 dark:text-slate-300">
            {t?.comparePgs || 'Compare PGs by rating, price and availability. Read real reviews from residents and pick the one that fits you.'}
          </p>
        </motion.div>

        {/* Search + Sort */}
        <div className="mt-8 flex flex-col sm:flex-row gap-3 max-w-2xl mx-auto">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t?.searchPg || 'Search by PG name...'}
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 dark:bg-slate-900 dark:text-white dark:border-white/10 placeholder:text-slate-400 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
            />
          </div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 dark:bg-slate-900 dark:text-white dark:border-white/10 outline-none focus:border-brand-500"
            >
              <option value="rating">Top rated</option>
              <option value="rent_low">Lowest rent</option>
              <option value="free_beds">Most beds</option>
            </select>
          </div>
        </div>
      </section>

      {/* PG Grid */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8 pb-20">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
          </div>
        ) : error ? (
          <p className="text-center text-slate-500 py-10">{error}</p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-slate-500 py-10">{t?.noPgs || 'No PGs found'}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((pg, i) => (
              <motion.div
                key={pg._id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, ease: EASE, delay: i * 0.05 }}
              >
                <Link
                  to={`/pg/${pg.slug}`}
                  className="block rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white dark:bg-surface p-5 shadow-card transition-shadow hover:shadow-soft hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-white truncate">{pg.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {pg.propertyType === 'hostel' ? 'Hostel' : 'PG'}
                      </p>
                    </div>
                    {pg.avgRating != null && (
                      <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-900/20 px-2.5 py-1 rounded-lg shrink-0">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{pg.avgRating}</span>
                        <span className="text-xs text-slate-400">({pg.reviewCount})</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <BedDouble className="h-4 w-4 text-slate-400 shrink-0" />
                      <span>{pg.freeBeds} {t?.beds || 'beds available'}</span>
                    </div>
                    {pg.rentFrom != null && (
                      <div className="flex items-center gap-2">
                        <IndianRupee className="h-4 w-4 text-slate-400 shrink-0" />
                        <span>₹{pg.rentFrom.toLocaleString('en-IN')}/month {pg.rentTo != null && pg.rentTo !== pg.rentFrom && `– ₹${pg.rentTo.toLocaleString('en-IN')}`}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Home className="h-4 w-4 text-slate-400 shrink-0" />
                      <span>{pg.roomCount} rooms</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-slate-400 shrink-0" />
                      <span className="truncate">Verified on Kirayanama</span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs text-slate-400">
                      {pg.phone ? pg.phone : '—'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 dark:text-brand-400">
                      {t?.viewDetails || 'View details'} <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
