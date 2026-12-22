import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Star, MessageSquare, Eye, EyeOff, Trash2, StarHalf,
} from 'lucide-react';
import { api, errMsg } from '../../api/client';
import {
  Button, Card, Badge, StatCard, PageHeader, EmptyState, Spinner,
} from '../../components/ui';

const CATEGORY_LABELS = {
  cleanliness: 'Cleanliness',
  food: 'Food',
  safety: 'Safety',
  facilities: 'Facilities',
  owner: 'Owner',
  value: 'Value',
};

export default function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ avgRating: null, totalCount: 0 });
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/reviews');
      setReviews(data.data.reviews);
      setStats({ avgRating: data.data.avgRating, totalCount: data.data.totalCount });
    } catch (e) {
      toast.error(errMsg(e, 'Could not load reviews'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleVisibility = async (review) => {
    try {
      await api.patch(`/reviews/${review._id}/visibility`, { approved: !review.isApproved });
      toast.success(review.isApproved ? 'Review hidden from public' : 'Review shown publicly');
      load();
    } catch (e) {
      toast.error(errMsg(e, 'Could not update review'));
    }
  };

  const deleteReview = async (review) => {
    try {
      await api.delete(`/reviews/${review._id}`);
      toast.success('Review deleted');
      load();
    } catch (e) {
      toast.error(errMsg(e, 'Could not delete review'));
    }
  };

  const visible = reviews.filter((r) => filter === 'all' ? true : filter === 'visible' ? r.isApproved : !r.isApproved);

  return (
    <div>
      <PageHeader
        title="Reviews & Feedback"
        subtitle="Public reviews from residents. Approve, hide, or delete."
        action={<Button variant="secondary" onClick={load}>Refresh</Button>}
      />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
        <StatCard
          icon={Star}
          tone="amber"
          label="Average Rating"
          value={stats.avgRating != null ? `${stats.avgRating} / 5` : '—'}
          sub={`${stats.totalCount} total reviews`}
        />
        <StatCard
          icon={MessageSquare}
          tone="blue"
          label="Visible"
          value={reviews.filter((r) => r.isApproved).length}
          sub="Shown to public"
        />
        <StatCard
          icon={EyeOff}
          tone="gray"
          label="Hidden"
          value={reviews.filter((r) => !r.isApproved).length}
          sub="Hidden from public"
        />
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4">
        {['all', 'visible', 'hidden'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition ${
              filter === f
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {f} ({f === 'all' ? reviews.length : f === 'visible' ? reviews.filter((r) => r.isApproved).length : reviews.filter((r) => !r.isApproved).length})
          </button>
        ))}
      </div>

      {/* Reviews list */}
      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : visible.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No reviews" message="Reviews from residents will appear here." />
      ) : (
        <div className="space-y-3">
          {visible.map((review) => (
            <Card key={review._id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {review.tenantId?.name || review.authorName || 'Anonymous'}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <Star key={i} className={`h-3 w-3 ${i <= review.rating ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200 dark:fill-slate-700'}`} />
                      ))}
                    </div>
                    {!review.isApproved && <Badge tone="gray">Hidden</Badge>}
                    {review.roomNumber && <Badge tone="blue">Room {review.roomNumber}</Badge>}
                  </div>

                  {review.comment && (
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {review.comment}
                    </p>
                  )}

                  {review.categories && Object.values(review.categories).some((v) => v != null) && (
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

                  <p className="mt-2 text-xs text-slate-400">
                    {new Date(review.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant={review.isApproved ? 'secondary' : 'primary'}
                    onClick={() => toggleVisibility(review)}
                  >
                    {review.isApproved ? <><EyeOff className="h-3.5 w-3.5" /> Hide</> : <><Eye className="h-3.5 w-3.5" /> Show</>}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                    onClick={() => deleteReview(review)}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
