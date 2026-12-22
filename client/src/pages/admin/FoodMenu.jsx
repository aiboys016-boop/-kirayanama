import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  UtensilsCrossed, Plus, Pencil, Trash2, Coffee, Soup, Cookie, Moon, CalendarDays, Sparkles,
  Calendar, Egg, Flame,
} from 'lucide-react';
import { api, errMsg } from '../../api/client';
import {
  Button, Card, Field, Input, Select, Spinner, EmptyState, ConfirmDialog, Modal,
  PageHeader, StatCard, Stagger, StaggerItem, fmtDate,
} from '../../components/ui';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const DAY_BADGE = {
  monday:    { label: 'Mon', bg: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
  tuesday:   { label: 'Tue', bg: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300' },
  wednesday: { label: 'Wed', bg: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  thursday:  { label: 'Thu', bg: 'bg-green-50 text-green-600 dark:bg-green-500/15 dark:text-green-300' },
  friday:    { label: 'Fri', bg: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  saturday:  { label: 'Sat', bg: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
  sunday:    { label: 'Sun', bg: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
};

const EMPTY = { day: 'monday', date: '', breakfast: '', lunch: '', snacks: '', dinner: '' };

const MEAL_ROWS = [
  { key: 'breakfast', label: 'Breakfast', icon: Coffee, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  { key: 'lunch',     label: 'Lunch',     icon: Soup,   tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  { key: 'snacks',    label: 'Snacks',    icon: Cookie, tile: 'bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-300' },
  { key: 'dinner',    label: 'Dinner',    icon: Moon,   tile: 'bg-indigo-50 text-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300' },
];

export default function AdminFoodMenu() {
  const [menus, setMenus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null | {} (new) | menu (edit)
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/food-menu');
      setMenus(data.data.menus);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setForm(EMPTY); setEditing({}); };
  const openEdit = (m) => {
    setForm({
      day: m.day,
      date: m.date ? m.date.slice(0, 10) : '',
      breakfast: m.breakfast || '',
      lunch: m.lunch || '',
      snacks: m.snacks || '',
      dinner: m.dinner || '',
    });
    setEditing(m);
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    if (!form.date || !form.breakfast || !form.lunch || !form.dinner) {
      return toast.error('Day, date, breakfast, lunch and dinner are required');
    }
    setBusy(true);
    try {
      if (editing._id) await api.put(`/food-menu/${editing._id}`, form);
      else await api.post('/food-menu', form);
      toast.success(editing._id ? 'Menu updated' : 'Menu added');
      setEditing(null);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/food-menu/${del._id}`);
      toast.success('Menu deleted');
      setDel(null);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  // KPI metrics computed from already-loaded data
  const daysCovered = new Set(menus.map((m) => m.day)).size;
  const withSnacks = menus.filter((m) => m.snacks && m.snacks.trim()).length;
  const fullMeals = menus.filter((m) => m.breakfast && m.lunch && m.dinner).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Food Menu"
        subtitle="Plan the weekly mess menu"
        action={<Button onClick={openNew}><Plus className="w-4 h-4" /> Add menu</Button>}
      />

      {!loading && menus.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={UtensilsCrossed} label="Menus planned" value={menus.length} tone="green" />
          <StatCard icon={CalendarDays} label="Days covered" value={`${daysCovered} / 7`} sub="of the week" tone="blue" />
          <StatCard icon={Sparkles} label="Full meal plans" value={fullMeals} sub="breakfast + lunch + dinner" tone="indigo" />
          <StatCard icon={Cookie} label="With snacks" value={withSnacks} tone="amber" />
        </div>
      )}

      {loading ? (
        <Card><Spinner /></Card>
      ) : menus.length === 0 ? (
        <Card>
          <EmptyState icon={UtensilsCrossed} title="No menu yet" message="Add the first day's menu to get started." action={<Button onClick={openNew}><Plus className="w-4 h-4" /> Add menu</Button>} />
        </Card>
      ) : (
        <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {menus.map((m) => {
            const badge = DAY_BADGE[m.day] || DAY_BADGE.monday;
            const hasSnacks = m.snacks && m.snacks.trim();
            return (
              <StaggerItem key={m._id} className="h-full">
                <div className="group h-full bg-white dark:bg-surface rounded-2xl border border-slate-200/70 dark:border-white/10 shadow-card hover:shadow-soft hover:-translate-y-0.5 transition duration-200 flex flex-col overflow-hidden">
                  {/* Header — day badge + date */}
                  <div className="relative px-5 pt-5 pb-4 border-b border-slate-100 dark:border-white/5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold ${badge.bg}`}>
                          {badge.label}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white capitalize text-[15px] leading-tight">{m.day}</p>
                          <p className="text-xs text-slate-400 flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> {fmtDate(m.date)}
                          </p>
                        </div>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-white flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110">
                        <UtensilsCrossed className="w-4.5 h-4.5" />
                      </div>
                    </div>
                  </div>

                  {/* Meal rows — clean, icon + label + dish */}
                  <div className="px-5 py-4 space-y-3 flex-1">
                    {MEAL_ROWS.map(({ key, label, icon: Icon, tile }) => {
                      const dish = m[key];
                      const showDish = dish && dish.trim();
                      return (
                        <div key={key} className={`flex items-center gap-3 rounded-xl ${showDish ? 'bg-slate-50/60 dark:bg-white/[0.03]' : ''} px-3 py-2`}>
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tile}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                            <p className={`text-sm font-medium truncate ${showDish ? 'text-slate-800 dark:text-slate-100' : 'text-slate-300 dark:text-slate-600'}`}>
                              {showDish ? dish : 'Not planned'}
                            </p>
                          </div>
                          {key === 'snacks' && showDish && (
                            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300 px-2 py-0.5 text-[10px] font-semibold">
                              <Flame className="w-3 h-3" /> Hot
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer — actions */}
                  <div className="border-t border-slate-100 dark:border-white/10 px-5 py-3 flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => openEdit(m)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-600 px-3 py-1.5 rounded-lg hover:bg-brand-50 dark:hover:bg-white/5 transition-colors"
                      aria-label="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => setDel(m)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-rose-500/15 transition-colors"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? 'Edit menu' : 'Add menu'} wide>
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Day" required>
              <Select value={form.day} onChange={set('day')}>
                {DAYS.map((d) => <option key={d} value={d} className="capitalize">{d}</option>)}
              </Select>
            </Field>
            <Field label="Date" required>
              <Input type="date" value={form.date} onChange={set('date')} />
            </Field>
          </div>
          <Field label="Breakfast" required><Input value={form.breakfast} onChange={set('breakfast')} placeholder="e.g. Poha, tea" /></Field>
          <Field label="Lunch" required><Input value={form.lunch} onChange={set('lunch')} placeholder="e.g. Dal, rice, roti, sabzi" /></Field>
          <Field label="Snacks"><Input value={form.snacks} onChange={set('snacks')} placeholder="e.g. Samosa, tea" /></Field>
          <Field label="Dinner" required><Input value={form.dinner} onChange={set('dinner')} placeholder="e.g. Paneer, roti, rice" /></Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save} loading={busy}>{editing?._id ? 'Save changes' : 'Add menu'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        loading={busy}
        title="Delete menu?"
        message={`The ${del?.day} menu will be removed. This cannot be undone.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
