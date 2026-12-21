import { useState, useEffect } from 'react';
import {
  Building2, Plus, BedDouble, Users, CheckCircle2, Loader2,
  ArrowRight, Trash2, Star,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';

const STATE_STYLE = {
  trialing: { label: 'Trial', cls: 'bg-gold-100 text-gold-700' },
  active: { label: 'Active', cls: 'bg-emerald-100 text-emerald-700' },
  expired: { label: 'Expired', cls: 'bg-red-100 text-red-700' },
  suspended: { label: 'Suspended', cls: 'bg-slate-200 text-slate-600' },
};

export default function Businesses() {
  const { managedBusinesses, activeOrgId, switchBusiness, refreshMe } = useAuth();
  const [list, setList] = useState(managedBusinesses || []);
  const [activeId, setActiveId] = useState(activeOrgId);
  const [loading, setLoading] = useState(!managedBusinesses || managedBusinesses.length === 0);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('pg');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const { data } = await api.get('/businesses');
      setList(data.data.businesses);
      setActiveId(data.data.activeId);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const doSwitch = async (id) => {
    switchBusiness(id);
    setActiveId(id);
    await refreshMe();
  };

  const createBusiness = async () => {
    const name = newName.trim();
    if (!name) { setError('Business name required'); return; }
    setBusy(true); setError('');
    try {
      const { data } = await api.post('/businesses', { name, propertyType: newType });
      await load();
      switchBusiness(data.data.id);
      await refreshMe();
      setNewName(''); setNewType('pg'); setAdding(false);
    } catch (e) {
      setError(e?.response?.data?.message || 'Could not create business');
    } finally {
      setBusy(false);
    }
  };

  const removeBusiness = async (id) => {
    if (!confirm('Remove this business from your managed list? Its data stays intact.')) return;
    try {
      await api.delete(`/businesses/${id}`);
      await load();
    } catch (e) {
      setError(e?.response?.data?.message || 'Could not remove business');
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Businesses</h1>
          <p className="text-sm text-slate-500 mt-0.5">One login, multiple PGs — switch and manage from here.</p>
        </div>
        <button
          onClick={() => setAdding((a) => !a)}
          className="flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="w-4 h-4" /> New business
        </button>
      </div>

      {/* Add form */}
      {adding && (
        <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-surface">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="PG / hostel name"
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
              autoFocus
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white dark:bg-slate-800"
            >
              <option value="pg">PG</option>
              <option value="hostel">Hostel</option>
            </select>
            <button onClick={createBusiness} disabled={busy}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              {busy ? 'Creating…' : 'Create'}
            </button>
          </div>
          {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-brand-400" />
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 py-16 text-center">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No businesses yet. Create your first PG to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((b) => {
            const isActive = activeId === b.id;
            const st = STATE_STYLE[b.state] || STATE_STYLE.trialing;
            return (
              <div
                key={b.id}
                className={`rounded-2xl border bg-white p-4 transition-all dark:bg-surface ${
                  isActive ? 'border-brand-300 ring-2 ring-brand-100 dark:border-brand-500/40 dark:ring-brand-500/20' : 'border-slate-200 dark:border-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl shrink-0 ${isActive ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300'}`}>
                    <Building2 className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900 truncate dark:text-white">{b.name}</p>
                      {b.isPrimary && <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Primary</span>}
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                      {isActive && <span className="flex items-center gap-1 text-[10px] font-bold text-brand-600"><CheckCircle2 className="w-3 h-3" /> Active</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" /> {b.beds || 0} beds</span>
                      <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {b.tenants || 0} tenants</span>
                      <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5" /> {b.plan}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!b.isPrimary && (
                      <button
                        onClick={() => removeBusiness(b.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/15 transition-colors"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => doSwitch(b.id)}
                      disabled={isActive}
                      className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                        isActive ? 'bg-slate-100 text-slate-400 dark:bg-white/10' : 'bg-brand-600 text-white hover:bg-brand-700'
                      }`}
                    >
                      {isActive ? 'Current' : 'Switch'}
                      {!isActive && <ArrowRight className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
