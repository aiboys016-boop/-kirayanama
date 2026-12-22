import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Wrench, CheckCircle2, ClipboardList, Loader2 } from 'lucide-react';
import { api, errMsg } from '../../api/client';
import { Card, Spinner, EmptyState, StatusBadge, fmtDateTime } from '../../components/ui';
import { StatDonut, SegmentBar } from '../../components/dashboard/widgets';
import { useAuth } from '../../context/AuthContext';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

function Stat({ icon: Icon, tile, label, value }) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 dark:border-white/10 py-3 last:border-0">
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tile}`}><Icon className="h-4 w-4" /></span>
      <span className="text-sm text-slate-600 dark:text-slate-300">{label}</span>
      <span className="ml-auto font-semibold tabular-nums text-slate-900 dark:text-white">{value}</span>
    </div>
  );
}

export default function StaffDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard/staff');
      setData(res.data.data);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;
  if (!data) return <EmptyState title="Dashboard unavailable" message="Could not load your tasks." />;

  const { stats, tasks } = data;
  const firstName = user?.name?.split(' ')[0] || 'there';
  const total = stats.assigned + stats.inProgress + stats.resolvedToday;
  const pct = total ? Math.round((stats.resolvedToday / total) * 100) : 0;
  const dateStr = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long' });

  return (
    <div className="space-y-5">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-600 dark:text-slate-300">{dateStr}</p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">{greeting()}, {firstName} 👋</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Here's your day at a glance.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Queue summary */}
        <div className="flex flex-col rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white dark:bg-surface p-6 shadow-card lg:col-span-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-600 dark:text-slate-300">Your queue</p>
          <div className="mt-1">
            <Stat icon={ClipboardList} tile="bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 dark:text-slate-300" label="Assigned" value={stats.assigned} />
            <Stat icon={Loader2} tile="bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300" label="In progress" value={stats.inProgress} />
            <Stat icon={CheckCircle2} tile="bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300" label="Resolved today" value={stats.resolvedToday} />
          </div>
          <div className="mt-auto pt-5">
            <SegmentBar segments={[
              { label: 'Assigned', value: stats.assigned, color: '#94a3b8' },
              { label: 'In progress', value: stats.inProgress, color: '#1d4e89' },
              { label: 'Resolved', value: stats.resolvedToday, color: '#475569' },
            ]} />
          </div>
        </div>

        {/* Progress donut */}
        <div className="flex flex-col items-center rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white dark:bg-surface p-6 shadow-card lg:col-span-4">
          <p className="self-start font-mono text-[10px] uppercase tracking-[0.18em] text-slate-600 dark:text-slate-300">Today's progress</p>
          <div className="my-3"><StatDonut value={pct} size={148} stroke={14} color="#1d4e89" label="Cleared" /></div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{stats.resolvedToday} of {total || 0} cleared</p>
        </div>

        {/* Visitors expected */}
        <div className="flex flex-col rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white dark:bg-surface p-6 shadow-card lg:col-span-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300"><ClipboardList className="h-5 w-5" /></span>
          <p className="mt-auto pt-6 font-display text-4xl font-semibold tabular-nums text-slate-900 dark:text-white">{stats.expectedVisitors}</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">visitors expected today</p>
        </div>
      </div>

      {/* Daily Checklist */}
      <Card title="Today's Checklist">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-white/5">
            <p className="text-2xl font-bold text-brand-600 dark:text-brand-300">{stats.assigned}</p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">Complaints to handle</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-white/5">
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-300">{stats.expectedVisitors}</p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">Visitors to check</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-white/5">
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-300">{stats.resolvedToday}</p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">Resolved today</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-white/5">
            <p className="text-2xl font-bold text-slate-700 dark:text-slate-200">{pct}%</p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">Tasks cleared</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
          {stats.assigned > 0 ? `Focus on ${stats.assigned} open complaint${stats.assigned === 1 ? '' : 's'} first.` : 'No complaints assigned — great work today!'}
          {stats.expectedVisitors > 0 ? ` ${stats.expectedVisitors} visitor${stats.expectedVisitors === 1 ? '' : 's'} expected for check-in.` : ''}
        </p>
      </Card>

      <Card title="My open tasks">
        {tasks.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="All clear" message="No tasks assigned to you right now." />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/10">
            {tasks.map((t) => (
              <div key={t._id} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"><Wrench className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{t.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{t.tenantId?.name || '—'}{t.roomId ? ` · Room ${t.roomId.roomNumber}` : ''} · {fmtDateTime(t.createdAt)}</p>
                </div>
                <StatusBadge status={t.priority} />
                <StatusBadge status={t.status} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
