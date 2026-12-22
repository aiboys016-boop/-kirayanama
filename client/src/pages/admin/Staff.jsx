import { useEffect, useState, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, UserX, UserCog, Users, UserCheck, Shield, Search, Crown, IndianRupee } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, errMsg, assetUrl } from '../../api/client';
import {
  Button, Card, Field, Input, Select, Modal, ConfirmDialog, TableSkeleton, EmptyState,
  StatusBadge, Badge, StatCard, Avatar, Table, TableRow, Td, PageHeader, inr, fmtDate,
  Pagination, usePagination,
} from '../../components/ui';

const EMPTY = { name: '', email: '', phone: '', password: '', staffType: 'maintenance', salary: '', manager: false, canSeeMoney: false };
const TYPES = ['maintenance', 'cleaning', 'security', 'cook', 'manager'];

const ROLE_TONE = {
  maintenance: 'blue',
  cleaning: 'indigo',
  security: 'red',
  cook: 'yellow',
  manager: 'green',
};

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

export default function Staff() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ staffType: '', search: '' });
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmOut, setConfirmOut] = useState(null);
  const [created, setCreated] = useState(null); // login details to share
  const { user } = useAuth();
  const isOwner = !user?.managerProfile;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/staff', { params: filter });
      setStaff(data.data.staff);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const stats = useMemo(() => {
    const active = staff.filter((s) => s.staffProfile?.status === 'active').length;
    const managers = staff.filter((s) => s.staffProfile?.staffType === 'manager').length;
    const payroll = staff.reduce((sum, s) => sum + (Number(s.staffProfile?.salary) || 0), 0);
    return { total: staff.length, active, managers, payroll };
  }, [staff]);

  const { page, setPage, totalPages, pageItems, total, pageSize } = usePagination(staff, 10);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const staffProfile = { staffType: form.manager ? 'manager' : form.staffType, salary: Number(form.salary) || 0 };
    try {
      let id = form._id;
      if (id) {
        await api.put(`/staff/${id}`, { name: form.name, phone: form.phone, staffProfile });
      } else {
        const { data } = await api.post('/staff', {
          name: form.name, email: form.email || undefined, phone: form.phone,
          password: form.password || undefined, staffProfile,
        });
        id = data.data.staff._id;
        setCreated({ name: form.name, phone: form.phone, ...data.data.login });
      }
      // Manager / Warden power (owner only)
      const wasManager = !!form._wasManager;
      if (isOwner && (form.manager !== wasManager || (form.manager && form.canSeeMoney !== form._wasMoney))) {
        await api.put(`/staff/${id}/manager`, { manager: form.manager, canSeeMoney: form.canSeeMoney });
      }
      toast.success(form._id ? 'Staff updated' : 'Staff added');
      setForm(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const deactivate = async () => {
    setBusy(true);
    try {
      await api.delete(`/staff/${confirmOut._id}`);
      toast.success('Staff deactivated');
      setConfirmOut(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff"
        subtitle={`${staff.length} member${staff.length === 1 ? '' : 's'} keeping the property running`}
        action={<Button onClick={() => setForm({ ...EMPTY })}><Plus className="w-4 h-4" /> Add staff</Button>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total staff" value={stats.total} tone="indigo" sub="All members on record" />
        <StatCard icon={UserCheck} label="Active" value={stats.active} tone="green" sub="Currently working" />
        <StatCard icon={Shield} label="Managers" value={stats.managers} tone="blue" sub="Supervisory roles" />
        <StatCard icon={UserCog} label="Monthly payroll" value={inr(stats.payroll)} tone="amber" sub="Across all staff" />
      </div>

      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              className="pl-9"
              placeholder="Search name or email…"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
            />
          </div>
          <Select value={filter.staffType} onChange={(e) => setFilter((f) => ({ ...f, staffType: e.target.value }))}>
            <option value="">All roles</option>
            {TYPES.map((t) => <option key={t} value={t}>{cap(t)}</option>)}
          </Select>
        </div>
      </Card>

      <Card>
        {loading ? (
          <TableSkeleton cols={6} />
        ) : staff.length === 0 ? (
          <EmptyState icon={UserCog} title="No staff found" message="Add maintenance, security, cooks and managers here." />
        ) : (
          <Table headers={['Member', 'Role', 'Phone', 'Salary', 'Joined', 'Status', 'Actions']}>
            {pageItems.map((s) => (
              <TableRow key={s._id} className="hover:bg-brand-50/40 dark:hover:bg-white/5 transition-colors">
                <Td>
                  <div className="flex items-center gap-3">
                    <Avatar name={s.name} src={assetUrl(s.profileImage)} size="sm" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">{s.name}</p>
                      <p className="text-xs text-slate-400 truncate">{s.email}</p>
                    </div>
                  </div>
                </Td>
                <Td>
                  {s.managerProfile ? (
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge tone="indigo"><Crown className="h-3 w-3" />Manager</Badge>
                      <span className="text-[11px] text-slate-500">{s.managerProfile.canSeeMoney ? 'sees money' : 'no money access'}</span>
                    </div>
                  ) : s.staffProfile?.staffType
                    ? <Badge tone={ROLE_TONE[s.staffProfile.staffType] || 'gray'}>{cap(s.staffProfile.staffType)}</Badge>
                    : <span className="text-slate-400">—</span>}
                </Td>
                <Td className="tabular-nums">{s.phone || <span className="text-slate-400">—</span>}</Td>
                <Td className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {s.staffProfile?.salary ? inr(s.staffProfile.salary) : <span className="font-normal text-slate-400">—</span>}
                </Td>
                <Td className="text-slate-500">{fmtDate(s.staffProfile?.joinedAt)}</Td>
                <Td><StatusBadge status={s.staffProfile?.status} /></Td>
                <Td>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() =>
                        setForm({
                          _id: s._id, name: s.name, email: s.email, phone: s.phone || '',
                          staffType: s.staffProfile?.staffType || 'maintenance',
                          salary: s.staffProfile?.salary ?? '',
                          manager: !!s.managerProfile, _wasManager: !!s.managerProfile,
                          canSeeMoney: !!s.managerProfile?.canSeeMoney, _wasMoney: !!s.managerProfile?.canSeeMoney,
                        })
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-white/5 transition-colors"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {s.staffProfile?.status === 'active' && (
                      <button onClick={() => setConfirmOut(s)} className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-rose-500/15 transition-colors" title="Deactivate">
                        <UserX className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </Td>
              </TableRow>
            ))}
          </Table>
        )}
        {!loading && total > 0 && (
          <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPage={setPage} />
        )}
      </Card>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?._id ? `Edit ${form.name}` : 'Add staff member'}>
        {form && (
          <form onSubmit={save} className="space-y-4">
            <Field label="Full name" required>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
            </Field>
            <Field label="Email" hint={form._id ? '' : 'Optional — without email they log in with their mobile number'}>
              <Input type="email" value={form.email?.endsWith('@noemail.kirayanama.in') ? '' : form.email} disabled={!!form._id} placeholder="optional" onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Phone">
                <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              </Field>
              <Field label="Role" required>
                <Select value={form.manager ? 'manager' : form.staffType} disabled={form.manager} onChange={(e) => setForm((f) => ({ ...f, staffType: e.target.value }))}>
                  {TYPES.map((t) => <option key={t} value={t}>{t === 'manager' ? 'Manager / Warden' : cap(t)}</option>)}
                </Select>
              </Field>
              <Field label="Salary (₹/month)">
                <Input type="number" min={0} value={form.salary} onChange={(e) => setForm((f) => ({ ...f, salary: e.target.value }))} />
              </Field>
              {!form._id && (
                <Field label="Password" hint="Blank = we make an easy one">
                  <Input type="text" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
                </Field>
              )}
            </div>
            {isOwner && (
              <div className={`rounded-xl border p-3.5 ${form.manager ? 'border-brand-300 bg-brand-50/60 dark:border-brand-500/40 dark:bg-brand-500/10' : 'border-slate-200 dark:border-white/10'}`}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" checked={form.manager}
                    onChange={(e) => setForm((f) => ({ ...f, manager: e.target.checked, canSeeMoney: e.target.checked ? f.canSeeMoney : false }))} />
                  <span>
                    <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white"><Crown className="h-4 w-4 text-brand-600" /> Make Manager / Warden</span>
                    <span className="block text-[13px] text-slate-500">Runs the PG like you: rooms, tenants, rent collection, complaints, visitors. Billing, settings and UPI ID stay with you.</span>
                  </span>
                </label>
                {form.manager && (
                  <label className="mt-3 flex cursor-pointer items-start gap-3 border-t border-brand-200/70 pt-3 dark:border-white/10">
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" checked={form.canSeeMoney}
                      onChange={(e) => setForm((f) => ({ ...f, canSeeMoney: e.target.checked }))} />
                    <span>
                      <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white"><IndianRupee className="h-4 w-4 text-emerald-600" /> Can see money & accounts</span>
                      <span className="block text-[13px] text-slate-500">Profit, expenses, reports, deposits and salaries. Leave off if you want to keep these to yourself.</span>
                    </span>
                  </label>
                )}
              </div>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" loading={busy}>{form._id ? 'Save changes' : 'Add staff'}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!created} onClose={() => setCreated(null)} title="Staff added ✓">
        {created && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">Send these login details to {created.name}. They open the same app and log in.</p>
            <div className="rounded-xl bg-slate-50 p-3.5 font-mono text-sm dark:bg-white/5">
              <div>Login: <b>{created.id}</b></div>
              <div>Password: <b>{created.password}</b></div>
            </div>
            {created.phone && (
              <a className="flex h-11 items-center justify-center rounded-xl bg-emerald-600 font-semibold text-white hover:bg-emerald-700"
                target="_blank" rel="noreferrer"
                href={`https://wa.me/91${String(created.phone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Namaste ${created.name} 🙏\nKirayanama app login:\n${window.location.origin}/login\nLogin: ${created.id}\nPassword: ${created.password}`)}`}>
                WhatsApp pe bhejein
              </a>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirmOut}
        onClose={() => setConfirmOut(null)}
        onConfirm={deactivate}
        loading={busy}
        title="Deactivate staff member?"
        message={`${confirmOut?.name} will no longer be able to log in or receive task assignments.`}
        confirmLabel="Deactivate"
      />
    </div>
  );
}
