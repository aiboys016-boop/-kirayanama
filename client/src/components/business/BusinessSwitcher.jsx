import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ChevronDown, Plus, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';

/**
 * Multi-business switcher — lets one owner switch between the PG/hostel
 * businesses they manage. Shown in the dashboard header. The selected org id
 * is sent as X-Org-Id on every API call (see api client interceptor).
 */
export default function BusinessSwitcher() {
  const { user, managedBusinesses, activeOrgId, switchBusiness, setManagedList, refreshMe } = useAuth();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('pg');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Only owners with >1 business need the switcher.
  if (user?.role !== 'admin' || !managedBusinesses || managedBusinesses.length < 1) return null;

  const current = managedBusinesses.find((b) => b.id === activeOrgId) || managedBusinesses[0];

  const doSwitch = async (id) => {
    switchBusiness(id);
    setOpen(false);
    // Reload /me so the active org propagates to all contexts.
    try { await refreshMe(); } catch { /* ignore */ }
  };

  const createBusiness = async () => {
    const name = newName.trim();
    if (!name) { setError('Business name required'); return; }
    setBusy(true); setError('');
    try {
      const { data } = await api.post('/businesses', { name, propertyType: newType });
      // Append the new business to the list locally + persist.
      const updated = [...managedBusinesses, data.data];
      setManagedList(updated);
      setNewName(''); setNewType('pg'); setAdding(false);
      // Switch to the newly created business.
      switchBusiness(data.data.id);
      await refreshMe();
    } catch (e) {
      setError(e?.response?.data?.message || 'Could not create business');
    } finally {
      setBusy(false);
    }
  };

  const removeBusiness = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Remove this business from your managed list? Its data stays intact.')) return;
    try {
      await api.delete(`/businesses/${id}`);
      const updated = managedBusinesses.filter((b) => b.id !== id);
      setManagedList(updated);
      if (activeOrgId === id && updated[0]) doSwitch(updated[0].id);
    } catch (e) {
      setError(e?.response?.data?.message || 'Could not remove business');
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white pl-2.5 pr-2 h-9 max-w-full sm:max-w-[200px] transition-colors hover:border-zinc-400 dark:border-white/10 dark:bg-white/5"
        aria-label="Switch business"
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-600 text-white shrink-0">
          <Building2 className="w-3.5 h-3.5" />
        </span>
        <span className="text-sm font-semibold text-slate-700 truncate dark:text-slate-200">{current?.name || 'Business'}</span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div role="region" aria-label="Business switcher panel" className="fixed left-3 right-3 top-[68px] sm:absolute sm:left-0 sm:right-auto sm:top-full sm:mt-2 sm:w-72 max-h-[calc(100dvh-148px)] overflow-y-auto overscroll-contain bg-white rounded-2xl border border-ink-200 shadow-pop z-50 py-1.5 animate-pop-in dark:bg-surface dark:border-white/10">
          <div className="px-4 py-2 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Your businesses</p>
            <button
              onClick={() => setAdding((a) => !a)}
              className="flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>

          {adding && (
            <div className="px-3 pb-3 space-y-2">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="PG / hostel name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
                autoFocus
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm bg-white dark:bg-slate-800"
              >
                <option value="pg">PG</option>
                <option value="hostel">Hostel</option>
              </select>
              {error && <p className="text-xs text-red-600">{error}</p>}
              <div className="flex gap-2">
                <button onClick={createBusiness} disabled={busy} className="flex-1 rounded-lg bg-brand-600 text-white text-sm font-semibold py-2 hover:bg-brand-700 disabled:opacity-50">
                  {busy ? 'Creating…' : 'Create'}
                </button>
                <button onClick={() => setAdding(false)} className="rounded-lg border border-slate-300 px-3 text-sm py-2">Cancel</button>
              </div>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto scrollbar-thin">
            {managedBusinesses.map((b) => (
              <button
                key={b.id}
                onClick={() => doSwitch(b.id)}
                className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5 ${activeOrgId === b.id ? 'bg-brand-50 dark:bg-brand-500/10' : ''}`}
              >
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${activeOrgId === b.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300'}`}>
                  <Building2 className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800 truncate dark:text-slate-100">{b.name}</p>
                  <p className="text-[11px] text-slate-400 capitalize">{b.propertyType}{b.isPrimary ? ' · Primary' : ''}</p>
                </div>
                {activeOrgId === b.id && <Check className="w-4 h-4 text-brand-600 shrink-0" />}
                {!b.isPrimary && (
                  <span
                    onClick={(e) => removeBusiness(b.id, e)}
                    className="shrink-0 text-slate-300 hover:text-red-500 transition-colors"
                    title="Remove"
                  >
                    <ChevronDown className="w-4 h-4 -rotate-90" />
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="border-t border-ink-100 mt-1 pt-1.5 px-4">
            <button
              onClick={() => { setOpen(false); navigate('/admin/businesses'); }}
              className="w-full text-left text-xs font-semibold text-slate-500 hover:text-brand-600 py-1.5"
            >
              Manage all businesses →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
