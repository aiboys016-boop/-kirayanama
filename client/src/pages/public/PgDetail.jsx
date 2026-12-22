import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Star, BedDouble, IndianRupee, Home, ShieldCheck, ArrowLeft, Clock,
  CheckCircle2, MessageCircle,
} from 'lucide-react';
import { api, errMsg } from '../../api/client';
import { LogoMark } from '../../components/brand/Logo';
import { Button, Input, Textarea, Badge } from '../../components/ui';
import { useLang } from '../../lib/i18n.jsx';

const EASE = [0.22, 1, 0.36, 1];

const CATEGORY_LABELS = {
  cleanliness: 'Cleanliness',
  food: 'Food',
  safety: 'Safety',
  facilities: 'Facilities',
  owner: 'Owner',
  value: 'Value for money',
};

function StarRow({ rating, size = 'md' }) {
  const sz = size === 'sm' ? 'h-3 w-3' : 'h-4 w-4';
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`${sz} ${i <= rating ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200 dark:fill-slate-700 dark:text-slate-700'}`} />
      ))}
    </div>
  );
}

export default function PgDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const { t } = useLang();

  const [form, setForm] = useState({
    rating: 5,
    categories: {},
    comment: '',
    roomNumber: '',
    durationMonths: '',
    isAnonymous: false,
    authorName: '',
  });

  const load = () => {
    setLoading(true);
    api.get(`/public/pgs/${encodeURIComponent(slug)}/reviews`)
      .then(({ data }) => setData(data.data))
      .catch((e) => setError(errMsg(e, 'Could not load PG details')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [slug]);

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await api.post(`/public/pgs/${encodeURIComponent(slug)}/reviews`, form);
      toast.success('Review submitted — thank you!');
      setShowForm(false);
      setForm({ rating: 5, categories: {}, comment: '', roomNumber: '', durationMonths: '', isAnonymous: false, authorName: '' });
      load();
    } catch (e) {
      setFormError(errMsg(e, 'Could not submit review'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-500 mb-4">{error || 'PG not found'}</p>
          <Link to="/pgs"><Button variant="secondary">← Back to PGs</Button></Link>
        </div>
      </div>
    );
  }

  const { pg, summary, reviews } = data;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/70 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-5 sm:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/pgs" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600 dark:hover:text-brand-400">
              <ArrowLeft className="h-4 w-4" /> {t?.pgs || 'PGs'}
            </Link>
            <LogoMark className="h-7 w-7" />
          </div>
          <Link to={`/book?org=${pg.slug}`}>
            <Button size="sm">{t?.enquire || 'Send enquiry'}</Button>
          </Link>
        </div>
      </header>

      {/* PG Header */}
      <section className="mx-auto max-w-5xl px-5 sm:px-8 py-8">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{pg.name}</h1>
              <p className="text-sm text-slate-500 mt-1">{pg.propertyType === 'hostel' ? 'Hostel' : 'PG'} · {pg.phone || 'Verified on Kirayanama'}</p>
            </div>
            <div className="flex items-center gap-3">
              {summary.avgRating != null ? (
                <div className="text-center">
                  <div className="text-3xl font-bold text-slate-900 dark:text-white">{summary.avgRating}</div>
                  <StarRow rating={Math.round(summary.avgRating)} size="sm" />
                  <div className="text-xs text-slate-400 mt-1">{summary.total} reviews</div>
                </div>
              ) : (
                <div className="text-center">
                  <div className="text-2xl font-bold text-slate-300 dark:text-slate-600">—</div>
                  <div className="text-xs text-slate-400 mt-1">No reviews yet</div>
                </div>
              )}
            </div>
          </div>

          {/* Quick facts */}
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-400"><BedDouble className="h-3.5 w-3.5" /> {t?.beds || 'Beds'}</div>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-1">{pg.freeBeds}</p>
            </div>
            {pg.rentFrom != null && (
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-400"><IndianRupee className="h-3.5 w-3.5" /> {t?.rent || 'Rent'}</div>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-1">₹{pg.rentFrom.toLocaleString('en-IN')}<span className="text-xs font-normal text-slate-400">/mo</span></p>
              </div>
            )}
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-400"><Home className="h-3.5 w-3.5" /> {t?.rooms || 'Rooms'}</div>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-1">{summary.total}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-400"><ShieldCheck className="h-3.5 w-3.5" /> {t?.verified || 'Verified'}</div>
              <p className="text-lg font-bold text-emerald-600 mt-1">✓</p>
            </div>
          </div>

          {/* Rating breakdown */}
          {summary.avgRating != null && (
            <div className="mt-6 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface p-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">{t?.ratingBreakdown || 'Rating breakdown'}</h3>
              <div className="space-y-2">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = summary.breakdown[star] || 0;
                  const pct = summary.total ? (count / summary.total) * 100 : 0;
                  return (
                    <div key={star} className="flex items-center gap-2">
                      <span className="text-xs text-slate-400 w-12">{star}★</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-slate-500 w-8 text-right">{count}</span>
                    </div>
                  );
                })}
              </div>
              {Object.values(summary.categories).some((v) => v != null) && (
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/5">
                  <h4 className="text-xs font-semibold text-slate-500 mb-2">{t?.byCategory || 'By category'}</h4>
                  <div className="flex flex-wrap gap-3">
                    {Object.entries(summary.categories).map(([cat, val]) =>
                      val != null ? (
                        <div key={cat} className="flex items-center gap-1.5 text-xs">
                          <span className="text-slate-500">{CATEGORY_LABELS[cat]}:</span>
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          <span className="font-bold text-slate-900 dark:text-white">{val}</span>
                        </div>
                      ) : null,
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </section>

      {/* Reviews section */}
      <section className="mx-auto max-w-5xl px-5 sm:px-8 pb-20">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {t?.reviews || 'Reviews'} ({summary.total})
          </h2>
          <Button size="sm" onClick={() => setShowForm(!showForm)}>
            {showForm ? t?.cancel || 'Cancel' : t?.writeReview || 'Write a review'}
          </Button>
        </div>

        {/* Review form */}
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface p-5 mb-6"
          >
            <form onSubmit={submit}>
              {formError && <p className="text-sm text-red-500 mb-3">{formError}</p>}

              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  {t?.yourRating || 'Your overall rating'}
                </label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setForm({ ...form, rating: i })}
                      className={`p-1 rounded-lg transition ${i <= form.rating ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                    >
                      <Star className={`h-7 w-7 ${i <= form.rating ? 'fill-amber-400' : ''}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  {t?.categoryRatings || 'Rate specific aspects (optional)'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {Object.entries(CATEGORY_LABELS).map(([cat, label]) => (
                    <div key={cat} className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-500 w-24">{label}:</span>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setForm({ ...form, categories: { ...form.categories, [cat]: i } })}
                          className={`p-0.5 rounded transition ${i <= (form.categories[cat] || 0) ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                        >
                          <Star className={`h-4 w-4 ${i <= (form.categories[cat] || 0) ? 'fill-amber-400' : ''}`} />
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {t?.comment || 'Your review'}
                </label>
                <Textarea
                  value={form.comment}
                  onChange={(e) => setForm({ ...form, comment: e.target.value })}
                  placeholder={t?.shareExperience || 'Share your experience...'}
                  maxLength={1000}
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    {t?.roomNumber || 'Room number (optional)'}
                  </label>
                  <Input
                    value={form.roomNumber}
                    onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
                    placeholder="e.g. 101"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    {t?.duration || 'Stay duration (months, optional)'}
                  </label>
                  <Input
                    type="number"
                    value={form.durationMonths}
                    onChange={(e) => setForm({ ...form, durationMonths: e.target.value })}
                    placeholder="e.g. 6"
                  />
                </div>
              </div>

              <div className="mb-4">
                <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isAnonymous}
                    onChange={(e) => setForm({ ...form, isAnonymous: e.target.checked })}
                    className="rounded border-slate-300 dark:border-white/20"
                  />
                  {t?.anonymous || 'Post anonymously'}
                </label>
                {!form.isAnonymous && (
                  <Input
                    className="mt-2"
                    value={form.authorName}
                    onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                    placeholder={t?.yourName || 'Your name'}
                  />
                )}
              </div>

              <Button type="submit" loading={submitting} className="w-full">
                {t?.submitReview || 'Submit review'}
              </Button>
            </form>
          </motion.div>
        )}

        {/* Reviews list */}
        {reviews.length === 0 ? (
          <div className="text-center py-12 text-slate-500">
            <MessageCircle className="h-10 w-10 mx-auto mb-3 text-slate-300" />
            <p>{t?.noReviews || 'No reviews yet. Be the first to share your experience!'}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((review, i) => (
              <motion.div
                key={review._id}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, ease: EASE, delay: i * 0.03 }}
                className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-white dark:bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {review.isAnonymous ? 'Anonymous' : review.authorName}
                      </span>
                      {review.roomNumber && (
                        <Badge tone="gray">Room {review.roomNumber}</Badge>
                      )}
                      {review.durationMonths != null && review.durationMonths !== '' && (
                        <Badge tone="gray">{review.durationMonths} mo</Badge>
                      )}
                    </div>
                    <div className="mt-1">
                      <StarRow rating={review.rating} size="sm" />
                    </div>
                    {review.comment && (
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {review.comment}
                      </p>
                    )}
                    {Object.values(review.categories || {}).some((v) => v != null) && (
                      <div className="mt-2 flex flex-wrap gap-3">
                        {Object.entries(review.categories).map(([cat, val]) =>
                          val != null ? (
                            <span key={cat} className="text-xs text-slate-400">
                              {CATEGORY_LABELS[cat]}: {val}★
                            </span>
                          ) : null,
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// Minimal toast helper — avoids importing react-hot-toast in public pages
function toast(msg) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-toast', { detail: msg }));
  }
}
