import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Plus, Pencil, Trash2, UserPlus, UserMinus, DoorOpen, LayoutGrid, BedDouble, Wrench, Search,
} from 'lucide-react';
import { api, errMsg } from '../../api/client';
import {
  Button, Card, Field, Input, Select, Modal, ConfirmDialog, Spinner, EmptyState,
  StatusBadge, Badge, StatCard, Avatar, ProgressBar, Table, TableRow, Td, PageHeader, inr,
  Pagination, usePagination,
} from '../../components/ui';

const EMPTY_FORM = { roomNumber: '', floor: 0, roomType: 'single', capacity: 1, rentAmount: '', facilities: '' };

const TYPE_TONE = { single: 'blue', double: 'indigo', triple: 'yellow', dormitory: 'gray' };
const initials = (n) => (n || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** Visual bed/room occupancy map — rooms grouped by floor, one cell per bed. */
function BedMap({ rooms, onAssign }) {
  const floors = [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b);
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-md bg-night-900" /> Occupied</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-md border border-dashed border-slate-300 bg-white dark:bg-surface" /> Vacant</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-md bg-amber-100 ring-1 ring-amber-200" /> Maintenance</span>
      </div>
      {floors.map((floor) => {
        const fr = rooms.filter((r) => r.floor === floor);
        const cap = fr.reduce((s, r) => s + (r.capacity || 0), 0);
        const occ = fr.reduce((s, r) => s + (r.currentOccupancy || 0), 0);
        const pct = cap ? Math.round((occ / cap) * 100) : 0;
        return (
          <div key={floor}>
            <div className="mb-3 flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-2">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Floor {floor}</h3>
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">{occ}/{cap} beds · {pct}% full</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {fr.map((r) => {
                const maint = r.status === 'maintenance';
                return (
                  <div key={r._id} className="rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white dark:bg-surface p-4 shadow-card">
                    <div className="flex items-start justify-between">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white">Room {r.roomNumber}</p>
                        <p className="text-xs capitalize text-slate-400">{r.roomType} · {inr(r.rentAmount)}</p>
                      </div>
                      {maint
                        ? <span className="shrink-0 rounded-full bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300 ring-1 ring-amber-200">Upkeep</span>
                        : <span className="shrink-0 font-mono text-[11px] text-slate-400">{r.currentOccupancy}/{r.capacity}</span>}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {Array.from({ length: r.capacity }).map((_, i) => {
                        const t = r.assignedTenants?.[i];
                        if (maint) return <span key={i} className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 ring-1 ring-amber-200"><Wrench className="h-4 w-4" /></span>;
                        if (t) return <span key={i} title={t.name} className="flex h-11 w-11 items-center justify-center rounded-xl bg-night-900 text-[11px] font-bold text-white" aria-label={`Bed occupied by ${t.name}`}>{initials(t.name)}</span>;
                        return (
                          <button key={i} onClick={() => onAssign(r)} title="Assign a tenant to this bed" aria-label="Assign a tenant to this bed"
                            className="flex h-11 w-11 items-center justify-center rounded-xl border border-dashed border-slate-300 text-slate-300 transition-colors hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-white/5 hover:text-brand-500">
                            <Plus className="h-4 w-4" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Rooms() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ status: '', roomType: '', search: '' });
  const [form, setForm] = useState(null); // null | {…} (with _id ⇒ edit)
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [assignFor, setAssignFor] = useState(null);
  const [tenants, setTenants] = useState([]);
  const [assignTenantId, setAssignTenantId] = useState('');
  const [view, setView] = useState('beds'); // 'beds' | 'table'

  // Quick setup: "Rooms 101 to 110, 2 beds each, ₹4,000" in one go.
  const [bulk, setBulk] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const bulkList = (() => {
    if (!bulk) return [];
    const a = parseInt(bulk.from, 10); const b = parseInt(bulk.to, 10);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b < a || b - a > 99) return [];
    return Array.from({ length: b - a + 1 }, (_, k) => String(a + k));
  })();
  const saveBulk = async () => {
    if (!bulkList.length) return toast.error('Check the room numbers (max 100 at once)');
    if (!(Number(bulk.rentAmount) > 0)) return toast.error('Enter rent per bed');
    setBulkBusy(true);
    const cap = Number(bulk.capacity) || 1;
    const type = cap === 1 ? 'single' : cap === 2 ? 'double' : cap === 3 ? 'triple' : 'dormitory';
    let ok = 0; const failed = [];
    for (const n of bulkList) {
      try {
        await api.post('/rooms', { roomNumber: n, floor: Number(bulk.floor) || 0, roomType: type, capacity: cap, rentAmount: Number(bulk.rentAmount), facilities: [] });
        ok += 1;
      } catch (e) { failed.push(`${n}: ${errMsg(e)}`); }
    }
    setBulkBusy(false);
    if (ok) toast.success(`${ok} room${ok > 1 ? 's' : ''} added`);
    if (failed.length) toast.error(failed.slice(0, 2).join(' · ') + (failed.length > 2 ? ` +${failed.length - 2}` : ''));
    setBulk(null);
    load();
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/rooms', { params: filter });
      setRooms(data.data.rooms);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const openAssign = async (room) => {
    setAssignFor(room);
    setAssignTenantId('');
    try {
      const { data } = await api.get('/tenants', { params: { status: 'active' } });
      setTenants(data.data.tenants);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const payload = {
      roomNumber: form.roomNumber,
      floor: Number(form.floor),
      roomType: form.roomType,
      capacity: Number(form.capacity),
      rentAmount: Number(form.rentAmount),
      facilities: String(form.facilities || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      ...(form._id && form.status === 'maintenance' ? { status: 'maintenance' } : {}),
    };
    try {
      if (form._id) {
        await api.put(`/rooms/${form._id}`, payload);
        toast.success('Room updated');
      } else {
        await api.post('/rooms', payload);
        toast.success('Room added');
      }
      setForm(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      await api.delete(`/rooms/${confirmDelete._id}`);
      toast.success('Room deleted');
      setConfirmDelete(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const doAssign = async () => {
    if (!assignTenantId) return toast.error('Pick a tenant');
    setBusy(true);
    try {
      await api.put(`/rooms/${assignFor._id}/assign-tenant`, { tenantId: assignTenantId });
      toast.success('Tenant assigned');
      setAssignFor(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const removeTenant = async (room, tenantId) => {
    try {
      await api.put(`/rooms/${room._id}/remove-tenant`, { tenantId });
      toast.success('Tenant removed from room');
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  // KPIs computed from the already-loaded rooms array
  const total = rooms.length;
  const occupied = rooms.filter((r) => r.status === 'occupied').length;
  const vacant = rooms.filter((r) => r.status === 'vacant').length;
  const maintenance = rooms.filter((r) => r.status === 'maintenance').length;
  const beds = rooms.reduce((s, r) => s + (r.capacity || 0), 0);
  const filled = rooms.reduce((s, r) => s + (r.currentOccupancy || 0), 0);

  // Client-side pagination for the table view only (bed-map uses the full array)
  const { page, setPage, totalPages, pageItems, total: pageTotal, pageSize } = usePagination(rooms, 10);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rooms"
        subtitle={`${rooms.length} room${rooms.length === 1 ? '' : 's'} across your property`}
        action={
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface p-1 text-sm">
              <button onClick={() => setView('beds')} className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${view === 'beds' ? 'bg-night-900 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>Beds</button>
              <button onClick={() => setView('table')} className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${view === 'table' ? 'bg-night-900 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>Table</button>
            </div>
            <Button variant="secondary" onClick={() => setBulk({ from: '101', to: '110', floor: 1, capacity: 2, rentAmount: '' })}>
              Add many
            </Button>
            <Button onClick={() => setForm({ ...EMPTY_FORM })}>
              <Plus className="w-4 h-4" /> Add room
            </Button>
          </div>
        }
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={LayoutGrid} tone="indigo" label="Total rooms" value={total} sub={`${beds} beds`} />
        <StatCard icon={BedDouble} tone="green" label="Occupied" value={occupied} sub={`${filled}/${beds} beds filled`} />
        <StatCard icon={DoorOpen} tone="amber" label="Vacant" value={vacant} sub="Ready to assign" />
        <StatCard icon={Wrench} tone="red" label="Maintenance" value={maintenance} sub="Out of service" />
      </div>

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              className="pl-9"
              placeholder="Search room number…"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
            />
          </div>
          <Select value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}>
            <option value="">All statuses</option>
            <option value="vacant">Vacant</option>
            <option value="partially_occupied">Partially occupied</option>
            <option value="occupied">Occupied</option>
            <option value="maintenance">Maintenance</option>
          </Select>
          <Select value={filter.roomType} onChange={(e) => setFilter((f) => ({ ...f, roomType: e.target.value }))}>
            <option value="">All types</option>
            <option value="single">Single</option>
            <option value="double">Double</option>
            <option value="triple">Triple</option>
            <option value="dormitory">Dormitory</option>
          </Select>
        </div>
      </Card>

      {/* List / bed-map */}
      {loading ? (
        <Card><Spinner /></Card>
      ) : rooms.length === 0 ? (
        <Card>
          <EmptyState
            icon={DoorOpen}
            title="No rooms found"
            message="Add your first room to start assigning tenants."
            action={<div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setBulk({ from: '101', to: '110', floor: 1, capacity: 2, rentAmount: '' })}>Add many rooms at once</Button>
              <Button variant="secondary" onClick={() => setForm({ ...EMPTY_FORM })}><Plus className="w-4 h-4" /> Add one room</Button>
            </div>}
          />
        </Card>
      ) : view === 'beds' ? (
        <BedMap rooms={rooms} onAssign={openAssign} />
      ) : (
        <Card>
          <Table headers={['Room', 'Type', 'Rent', 'Occupancy', 'Status', 'Tenants', 'Actions']}>
            {pageItems.map((r) => {
              const full = r.currentOccupancy >= r.capacity;
              const occTone = full ? 'green' : r.currentOccupancy ? 'amber' : 'slate';
              return (
                <TableRow key={r._id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300 flex items-center justify-center shrink-0">
                        <DoorOpen className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">Room {r.roomNumber}</p>
                        <p className="text-xs text-slate-400">Floor {r.floor}</p>
                      </div>
                    </div>
                  </Td>
                  <Td><Badge tone={TYPE_TONE[r.roomType] || 'gray'}>{r.roomType}</Badge></Td>
                  <Td className="font-semibold text-slate-900 dark:text-white tabular-nums">{inr(r.rentAmount)}</Td>
                  <Td>
                    <div className="w-28">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{r.currentOccupancy}/{r.capacity}</span>
                        {full && <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300">Full</span>}
                      </div>
                      <ProgressBar value={r.currentOccupancy} max={r.capacity} tone={occTone} />
                    </div>
                  </Td>
                  <Td><StatusBadge status={r.status} /></Td>
                  <Td>
                    {r.assignedTenants?.length ? (
                      <div className="space-y-1.5">
                        {r.assignedTenants.map((t) => (
                          <div key={t._id} className="flex items-center gap-2 text-xs group/tenant">
                            <Avatar name={t.name} size="xs" />
                            <span className="text-slate-700 dark:text-slate-200 truncate max-w-[8rem]">{t.name}</span>
                            <button
                              onClick={() => removeTenant(r, t._id)}
                              className="text-slate-400 hover:text-red-500 opacity-100 lg:opacity-0 lg:group-hover/tenant:opacity-100 transition"
                              title="Remove from room"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Empty</span>
                    )}
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openAssign(r)}
                        disabled={r.status === 'maintenance' || r.currentOccupancy >= r.capacity}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-white/5 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                        title="Assign tenant"
                      >
                        <UserPlus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() =>
                          setForm({ ...r, facilities: (r.facilities || []).join(', ') })
                        }
                        className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-white/5 transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setConfirmDelete(r)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </Td>
                </TableRow>
              );
            })}
          </Table>
          {pageTotal > 0 && (
            <Pagination page={page} totalPages={totalPages} total={pageTotal} pageSize={pageSize} onPage={setPage} />
          )}
        </Card>
      )}

      {/* Add/Edit modal */}
      <Modal open={!!form} onClose={() => setForm(null)} title={form?._id ? `Edit room ${form.roomNumber}` : 'Add room'}>
        {form && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Room number" required>
                <Input value={form.roomNumber} onChange={(e) => setForm((f) => ({ ...f, roomNumber: e.target.value }))} required />
              </Field>
              <Field label="Floor" required>
                <Input type="number" min={0} value={form.floor} onChange={(e) => setForm((f) => ({ ...f, floor: e.target.value }))} required />
              </Field>
              <Field label="Room type" required>
                <Select value={form.roomType} onChange={(e) => setForm((f) => ({ ...f, roomType: e.target.value }))}>
                  <option value="single">Single</option>
                  <option value="double">Double</option>
                  <option value="triple">Triple</option>
                  <option value="dormitory">Dormitory</option>
                </Select>
              </Field>
              <Field label="Capacity" required>
                <Input type="number" min={1} max={20} value={form.capacity} onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))} required />
              </Field>
            </div>
            <Field label="Monthly rent (₹)" required>
              <Input type="number" min={0} value={form.rentAmount} onChange={(e) => setForm((f) => ({ ...f, rentAmount: e.target.value }))} required />
            </Field>
            <Field label="Facilities" hint="Comma separated — AC, Wi-Fi, Balcony…">
              <Input value={form.facilities} onChange={(e) => setForm((f) => ({ ...f, facilities: e.target.value }))} />
            </Field>
            {form._id && (
              <Field label="Status">
                <Select
                  value={form.status === 'maintenance' ? 'maintenance' : 'auto'}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, status: e.target.value === 'maintenance' ? 'maintenance' : 'vacant' }))
                  }
                >
                  <option value="auto">Auto (from occupancy)</option>
                  <option value="maintenance">Under maintenance</option>
                </Select>
              </Field>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" loading={busy}>{form._id ? 'Save changes' : 'Add room'}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Assign modal */}
      <Modal open={!!assignFor} onClose={() => setAssignFor(null)} title={`Assign tenant to room ${assignFor?.roomNumber}`}>
        <Field label="Tenant" hint="Only active tenants are listed">
          <Select value={assignTenantId} onChange={(e) => setAssignTenantId(e.target.value)}>
            <option value="">Select tenant…</option>
            {tenants.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name} ({t.email}){t.tenantProfile?.roomId ? ' — currently in a room' : ''}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setAssignFor(null)}>Cancel</Button>
          <Button onClick={doAssign} loading={busy}>Assign</Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={doDelete}
        loading={busy}
        title="Delete room?"
        message={`Room ${confirmDelete?.roomNumber} will be permanently deleted. Rooms with assigned tenants cannot be deleted.`}
        confirmLabel="Delete"
      />

      <Modal open={!!bulk} onClose={() => setBulk(null)} title="Add many rooms at once">
        {bulk && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="From room no."><Input inputMode="numeric" value={bulk.from} onChange={(e) => setBulk((b) => ({ ...b, from: e.target.value }))} /></Field>
              <Field label="To room no."><Input inputMode="numeric" value={bulk.to} onChange={(e) => setBulk((b) => ({ ...b, to: e.target.value }))} /></Field>
              <Field label="Floor"><Input type="number" min={0} value={bulk.floor} onChange={(e) => setBulk((b) => ({ ...b, floor: e.target.value }))} /></Field>
              <Field label="Beds in each room"><Input type="number" min={1} max={20} value={bulk.capacity} onChange={(e) => setBulk((b) => ({ ...b, capacity: e.target.value }))} /></Field>
            </div>
            <Field label="Rent per bed / month (₹)"><Input type="number" min={0} value={bulk.rentAmount} onChange={(e) => setBulk((b) => ({ ...b, rentAmount: e.target.value }))} placeholder="e.g. 4000" /></Field>
            <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">
              {bulkList.length ? <>This adds <b>{bulkList.length} rooms</b> ({bulkList[0]}–{bulkList[bulkList.length - 1]}) = <b>{bulkList.length * (Number(bulk.capacity) || 1)} beds</b>. You can edit any room later.</> : 'Enter a valid range (max 100 rooms).'}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setBulk(null)}>Cancel</Button>
              <Button loading={bulkBusy} onClick={saveBulk}>Add {bulkList.length || ''} rooms</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
