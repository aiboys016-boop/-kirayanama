/**
 * Kirayanama UI kit — small, composable building blocks shared by every page.
 * Production-grade: layered shadows, focus rings, subtle motion, slate palette.
 */
import { useEffect, useState, useMemo, useRef, Children, forwardRef, useId, cloneElement, isValidElement } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus } from '../../lib/useDialogFocus';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Inbox, X, AlertTriangle, ChevronLeft, ChevronRight, Eye, EyeOff, ChevronDown, Check } from 'lucide-react';

/* Motion primitives — re-exported so pages import everything from one place. */
export { Reveal, Stagger, StaggerItem, TableRow, AnimatedNumber, EASE } from './motion';
import { Sparkbars, Delta } from './charts.jsx';
export { Sparkbars, Delta } from './charts.jsx';

/* ── Button ─────────────────────────────────────────────────────────── */
const btnVariants = {
  // Graphite primary (dark mode flips to a white button — sharp, Vercel-style)
  primary: 'bg-night-900 text-white hover:bg-night-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_2px_8px_-2px_rgba(24,24,27,0.45)] hover:shadow-[0_6px_16px_-4px_rgba(24,24,27,0.5)] focus-visible:ring-brand-500/40 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200',
  secondary: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:border-slate-400 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] focus-visible:ring-slate-400/40 dark:bg-surface2 dark:text-slate-200 dark:border-white/15 dark:hover:bg-white/5 dark:hover:border-white/25 dark:shadow-none',
  danger: 'bg-rose-50 text-rose-600 border border-rose-500/25 hover:bg-rose-100 focus-visible:ring-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/20 dark:hover:bg-rose-500/25',
  ghost: 'text-slate-600 hover:bg-slate-100 focus-visible:ring-slate-400/40 dark:text-slate-300 dark:hover:bg-white/10',
  success: 'bg-emerald-50 text-emerald-700 border border-emerald-600/25 hover:bg-emerald-100 focus-visible:ring-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/20 dark:hover:bg-emerald-500/25',
};
export function Button({ variant = 'primary', size = 'md', loading, className = '', children, ...rest }) {
  const sizes = { sm: 'h-8 px-3 text-xs', md: 'h-10 px-4 text-sm', lg: 'h-11 px-6 text-[15px]' };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition duration-150 outline-none focus-visible:ring-4 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${btnVariants[variant]} ${sizes[size]} ${className}`}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}

/* ── Inputs ─────────────────────────────────────────────────────────── */
export function Field({ label, error, required, children, hint, className = '' }) {
  const generatedId = useId();
  // Associate direct, labelable controls without replacing refs or RHF handlers.
  const controls = Children.toArray(children);
  const control = controls.find((child) => isValidElement(child) &&
    (['input', 'select', 'textarea'].includes(child.type) ||
      [Input, PasswordInput, Select, Textarea].includes(child.type)));
  const id = control?.props.id || generatedId;
  const messageId = `${id}-message`;
  const content = controls.map((child) => child === control ? cloneElement(child, {
    id,
    'aria-invalid': error ? true : child.props['aria-invalid'],
    'aria-describedby': [child.props['aria-describedby'], (error || hint) && messageId].filter(Boolean).join(' ') || undefined,
  }) : child);
  return (
    <div className={className}>
      {label && (
        <label htmlFor={control ? id : undefined} className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-300">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      {content}
      {hint && !error && <p id={messageId} className="text-xs text-slate-400 mt-1">{hint}</p>}
      {error && <p id={messageId} className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}

export const inputCls = (error) =>
  `w-full h-10 px-3.5 rounded-xl border text-sm bg-white text-slate-900 placeholder:text-slate-400 transition outline-none focus:ring-4 focus:ring-brand-500/10 focus:border-brand-500 dark:bg-surface2 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-brand-400 ${
    error ? 'border-red-400 focus:ring-red-500/10 focus:border-red-500' : 'border-slate-300 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/20'
  }`;

export const Input = forwardRef(function Input({ error, className = '', ...rest }, ref) {
  return <input ref={ref} className={`${inputCls(error)} ${className}`} {...rest} />;
});

/** Password field with a show/hide toggle. Forwards refs/props (RHF-friendly). */
export const PasswordInput = forwardRef(function PasswordInput({ error, className = '', ...rest }, ref) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input ref={ref} type={show ? 'text' : 'password'} className={`${inputCls(error)} pr-10 ${className}`} {...rest} />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-600"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
});

/**
 * Themed select — same API as a native <select> (value / onChange / <option>
 * children, onChange receives { target: { value } }), but renders a fully
 * styled dropdown (light + dark) in a portal so it never clips inside modals.
 */
export function Select({ value, onChange, children, error, className = '', disabled, placeholder = 'Select…', ...rest }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const items = Children.toArray(children)
    .filter((c) => c?.type === 'option')
    .map((c) => ({ value: c.props.value, label: c.props.children, disabled: c.props.disabled }));
  const selected = items.find((i) => String(i.value) === String(value));

  const place = () => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return;
    // Open toward the available space, including on short/landscape screens.
    // A fixed minimum height used to push the last options below the viewport.
    const viewport = window.visualViewport;
    const leftEdge = viewport?.offsetLeft || 0;
    const topEdge = viewport?.offsetTop || 0;
    const viewportWidth = viewport?.width || window.innerWidth;
    const bottomEdge = topEdge + (viewport?.height || window.innerHeight);
    const gap = 6;
    const margin = 8;
    const below = Math.max(0, bottomEdge - r.bottom - gap - margin);
    const above = Math.max(0, r.top - topEdge - gap - margin);
    const desired = Math.min(288, items.length * 44 + 10);
    const up = below < desired && above > below;
    const maxH = Math.min(288, up ? above : below);
    const width = Math.min(r.width, viewportWidth - margin * 2);
    setPos({
      left: Math.max(leftEdge + margin, Math.min(r.left, leftEdge + viewportWidth - width - margin)),
      ...(up ? { bottom: window.innerHeight - r.top + gap } : { top: r.bottom + gap }),
      width,
      maxH,
    });
  };
  const toggle = () => { if (disabled) return; if (!open) place(); setOpen((o) => !o); };

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (triggerRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onEsc = (e) => { if (e.key === 'Escape') { setOpen(false); triggerRef.current?.focus(); } };
    const onMove = (e) => {
      // Options must remain open while the user scrolls the options themselves.
      if (e?.target instanceof Node && panelRef.current?.contains(e.target)) return;
      setOpen(false); // background scroll/resize invalidates the fixed position
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onEsc);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onEsc);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  useEffect(() => {
    if (open) (panelRef.current?.querySelector('[aria-selected="true"]:not(:disabled)') || panelRef.current?.querySelector('button:not(:disabled)'))?.focus();
  }, [open]);
  const pick = (v) => { onChange?.({ target: { value: v } }); setOpen(false); triggerRef.current?.focus(); };
  const moveOption = (event) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const options = [...panelRef.current.querySelectorAll('button:not(:disabled)')];
    const current = options.indexOf(document.activeElement);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (current + (event.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length;
    options[index]?.focus();
  };

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        {...rest}
        disabled={disabled}
        onClick={toggle}
        onKeyDown={(event) => { if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); if (!open) { place(); setOpen(true); } } }}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${inputCls(error)} ${className} flex cursor-pointer items-center justify-between gap-2 text-left ${open ? 'border-brand-500 ring-4 ring-brand-500/10' : ''}`}
      >
        <span className={`truncate ${selected ? '' : 'text-slate-400'}`}>{selected ? selected.label : placeholder}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && pos && createPortal(
        <motion.div
          ref={panelRef}
          role="listbox"
          onKeyDown={moveOption}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
          style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width, maxHeight: pos.maxH }}
          className="z-[70] overflow-y-auto scrollbar-thin rounded-xl border border-slate-200 bg-white p-1 shadow-pop dark:border-white/10 dark:bg-surface2"
        >
          {items.map((it) => {
            const isSel = String(it.value) === String(value);
            return (
              <button
                key={String(it.value)}
                type="button"
                role="option"
                aria-selected={isSel}
                disabled={it.disabled}
                onClick={() => pick(it.value)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  isSel
                    ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-200'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5'
                } ${it.disabled ? 'cursor-not-allowed opacity-40' : ''}`}
              >
                <span className="truncate">{it.label}</span>
                {isSel && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </motion.div>,
        document.body,
      )}
    </>
  );
}

export function Textarea({ error, className = '', rows = 3, ...rest }) {
  return (
    <textarea
      rows={rows}
      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 placeholder:text-slate-400 transition outline-none focus:ring-4 focus:ring-brand-500/10 focus:border-brand-500 dark:bg-surface2 dark:text-slate-100 dark:placeholder:text-slate-500 ${
        error ? 'border-red-400' : 'border-slate-300 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/20'
      } ${className}`}
      {...rest}
    />
  );
}

/* ── Card ───────────────────────────────────────────────────────────── */
export function Card({ title, action, className = '', children }) {
  return (
    <div className={`bg-white rounded-2xl border border-slate-200/70 shadow-card dark:bg-surface dark:border-white/10 dark:shadow-none ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-white/10">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
          {action}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  );
}

/* ── Badge ──────────────────────────────────────────────────────────── */
const badgeTones = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-500/15 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/20',
  red: 'bg-rose-50 text-rose-500 ring-rose-400/15 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/20',
  yellow: 'bg-amber-50 text-amber-700 ring-amber-400/15 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-400/15 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/20',
  gray: 'bg-slate-100 text-slate-500 ring-slate-400/15 dark:bg-white/10 dark:text-slate-300 dark:ring-white/15',
  indigo: 'bg-brand-50 text-brand-600 ring-brand-500/15 dark:bg-brand-500/20 dark:text-brand-200 dark:ring-white/10',
};
export function Badge({ tone = 'gray', children }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium capitalize ring-1 ring-inset ${badgeTones[tone]}`}>
      {children}
    </span>
  );
}

/** Map any status string to a sensible tone. */
export function StatusBadge({ status }) {
  // 'indigo' maps to the brand (ember) tone — success reads on-brand, never green.
  const tones = {
    paid: 'indigo', resolved: 'indigo', active: 'indigo', checked_in: 'indigo', occupied: 'indigo', success: 'indigo',
    pending: 'yellow', expected: 'yellow', partially_occupied: 'yellow', in_progress: 'blue', assigned: 'blue',
    overdue: 'red', rejected: 'red', failed: 'red', inactive: 'gray', moved_out: 'gray', maintenance: 'red',
    vacant: 'gray', checked_out: 'gray', urgent: 'red', high: 'red', medium: 'yellow', low: 'gray',
    important: 'yellow', normal: 'gray',
  };
  const tone = tones[status] || 'gray';
  const dot = { green: 'bg-emerald-400', red: 'bg-rose-400', yellow: 'bg-amber-400', blue: 'bg-sky-400', gray: 'bg-slate-300', indigo: 'bg-brand-400' }[tone];
  return (
    <Badge tone={tone}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {String(status || '—').replace(/_/g, ' ')}
    </Badge>
  );
}

/* ── Modal ──────────────────────────────────────────────────────────── */
export function Modal({ open, onClose, title, children, wide }) {
  const dialogRef = useDialogFocus(open, onClose);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            className="absolute inset-0 bg-slate-900/60"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          />
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            className={`relative flex min-h-0 min-w-0 flex-col bg-white rounded-3xl shadow-pop w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90dvh] overflow-hidden dark:bg-surface dark:ring-1 dark:ring-white/10 sm:mx-auto`}
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-100 bg-white rounded-t-3xl dark:border-white/10 dark:bg-surface">
              <h3 className="min-w-0 break-words text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
              <button onClick={onClose} className="w-8 h-8 shrink-0 -mr-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors dark:hover:text-white dark:hover:bg-white/10" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div data-modal-body className="min-h-0 min-w-0 overflow-y-auto overscroll-contain scrollbar-thin px-4 sm:px-6 py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Confirmation dialog */
export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', danger = true, loading }) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="flex gap-3">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${danger ? 'bg-red-50 dark:bg-rose-500/15' : 'bg-amber-50 dark:bg-amber-500/15'}`}>
          <AlertTriangle className={`w-5 h-5 ${danger ? 'text-red-500 dark:text-rose-300' : 'text-amber-500 dark:text-amber-300'}`} />
        </div>
        <p className="text-sm text-slate-600 pt-2 dark:text-slate-300">{message}</p>
      </div>
      <div className="flex justify-end gap-3 mt-6">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

/* ── Drawer (slide-over quick-view) ─────────────────────────────────── */
export function Drawer({ open, onClose, title, subtitle, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onEsc = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onEsc);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // lock background scroll while open
    return () => {
      document.removeEventListener('keydown', onEsc);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-slate-900/55"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            className="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-pop flex flex-col dark:bg-surface dark:border-l dark:border-white/10"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          >
            <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-100 dark:border-white/10">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 truncate dark:text-white">{title}</h3>
                {subtitle && <p className="text-xs text-slate-400 truncate mt-0.5">{subtitle}</p>}
              </div>
              <button onClick={onClose} className="w-8 h-8 -mr-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 dark:hover:text-white dark:hover:bg-white/10" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-thin px-6 py-5">{children}</div>
            {footer && <div className="border-t border-slate-100 px-6 py-4 bg-slate-50/60 dark:border-white/10 dark:bg-white/5">{footer}</div>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Label/value row for use inside a Drawer. */
export function DetailRow({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-slate-100 last:border-0 dark:border-white/10">
      <span className="text-sm text-slate-500 shrink-0 dark:text-slate-400">{label}</span>
      <span className="text-sm font-medium text-slate-900 text-right min-w-0 break-words dark:text-slate-100">{children}</span>
    </div>
  );
}

/* ── States ─────────────────────────────────────────────────────────── */
export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-400">
      <Loader2 className="w-7 h-7 animate-spin mb-3 text-brand-500" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

/** Shimmer placeholder for loading states (feels faster than a spinner). */
export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/70 dark:bg-white/10 ${className}`} />;
}

/** Table loading skeleton — mimics an avatar + name rows + columns. */
export function TableSkeleton({ rows = 6, cols = 5 }) {
  return (
    <div role="status" aria-label="Loading" className="animate-fade-in-up">
      <div className="hidden gap-4 border-b border-slate-200 pb-3 sm:flex">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className={`h-2.5 ${i === 0 ? 'w-28' : 'flex-1'}`} />
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4 py-3.5">
            <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-2.5 w-1/4" />
            </div>
            {Array.from({ length: Math.max(0, cols - 2) }).map((_, c) => (
              <Skeleton key={c} className="hidden h-3 flex-1 sm:block" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** KPI strip loading skeleton — matches the StatCard grid. */
export function StatStripSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:bg-surface dark:border-white/10 dark:shadow-none">
          <div className="flex items-start justify-between">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="h-9 w-9 rounded-xl" />
          </div>
          <Skeleton className="mt-3 h-7 w-24" />
          <Skeleton className="mt-2.5 h-2.5 w-16" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', message, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-50 ring-1 ring-slate-200/70 flex items-center justify-center mb-4 dark:from-white/10 dark:to-white/5 dark:ring-white/10">
        <Icon className="w-7 h-7 text-slate-400" />
      </div>
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      {message && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-xs">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ── Stat card (dashboards) ─────────────────────────────────────────── */
/**
 * KPI tile — label + icon chip on top, a large tabular value below.
 * `accent` renders the navy hero treatment for a featured metric.
 */
/**
 * KPI card. `spark` (a real CSS color) + `series` (numbers) render the mini
 * bar-chart at the foot of the card; `delta` (signed %) shows a trend pill by
 * the label. `accent` promotes the card to the graphite hero slab.
 */
export function StatCard({ icon: Icon, label, value, sub, accent = false, tone = 'zinc', spark, series, delta }) {
  // Calm, flat number card. `accent` = the one number that matters on the page:
  // same card, brand-coloured value (no gradient hero blocks).
  const chip = accent || tone === 'ember'
    ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'
    : 'bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400';
  return (
    <motion.div
      className="relative min-w-0 rounded-2xl border border-slate-200/80 bg-white p-3 sm:p-5 shadow-card dark:bg-surface dark:border-white/10 dark:shadow-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <p className="text-[12px] sm:text-[13px] font-medium leading-snug text-slate-500 dark:text-slate-400">{label}</p>
          <Delta value={delta} />
        </div>
        {Icon && (
          <span className={`hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${chip}`}>
            <Icon className="h-4 w-4" strokeWidth={2} />
          </span>
        )}
      </div>
      <p className={`mt-1.5 sm:mt-2 text-[19px] sm:text-[26px] leading-tight font-bold tracking-tight tabular-nums break-words ${accent ? 'text-brand-700 dark:text-brand-300' : 'text-slate-900 dark:text-white'}`}>{value}</p>
      {sub && <p className="mt-1 text-[11px] sm:text-xs leading-snug text-slate-500 dark:text-slate-400">{sub}</p>}
      {series && <Sparkbars data={series} color={spark || (accent ? '#4f86bf' : '#a1a1aa')} className="mt-3" />}
    </motion.div>
  );
}

/* ── Table ──────────────────────────────────────────────────────────── */
/**
 * Rows passed as <TableRow> cascade in (staggered). Plain <tr> children still
 * work and simply render without animation — fully backward compatible.
 */
export function Table({ headers, children }) {
  // On phones the table turns into stacked cards (see .kt-stack in index.css).
  // Each cell gets its column name as a data-label so the card can show it.
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const primary = headers.findIndex((h) => h);
    const label = () => {
      el.querySelectorAll('tbody > tr').forEach((tr) => {
        Array.from(tr.children).forEach((td, i) => {
          const h = headers[i] || '';
          if (td.getAttribute('data-label') !== h) td.setAttribute('data-label', h);
          td.classList.toggle('kt-primary', i === primary);
          td.classList.toggle('kt-actions', /^(actions?|pass)?$/i.test(h) && i !== primary);
          const txt = td.textContent.trim();
          td.classList.toggle('kt-empty', i !== primary && !td.querySelector('button,a,input,svg,img') && (txt === '' || txt === '—' || txt === '-'));
        });
      });
    };
    label();
    const mo = new MutationObserver(label);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [headers.join('|')]);
  return (
    <div className="kt-table-wrap">
      <table ref={ref} className="kt-stack w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:text-slate-400 dark:border-white/10">
            {headers.map((h) => (
              <th key={h} className="py-3 px-3 font-semibold whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        {/* A one-time fade on mount — NOT a per-row stagger, so paginating
            (which remounts the keyed rows) doesn't re-animate and "shake". */}
        <motion.tbody
          className="divide-y divide-slate-100 [&>tr]:transition-colors [&>tr:hover]:bg-slate-50/70 dark:divide-white/10 dark:[&>tr:hover]:bg-white/5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          {children}
        </motion.tbody>
      </table>
    </div>
  );
}

export const Td = ({ className = '', children }) => (
  <td className={`py-3 px-3 align-middle text-slate-600 dark:text-slate-300 ${className}`}>{children}</td>
);

/* ── Pagination ─────────────────────────────────────────────────────── */
/**
 * Client-side pagination helper. Slices `items` into pages of `pageSize` and
 * keeps the current page valid as the list grows or shrinks (e.g. filtering).
 */
export function usePagination(items, pageSize = 10) {
  const [page, setPage] = useState(1);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  // Clamp the page whenever the filtered list changes size.
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page, totalPages]);
  const pageItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize],
  );
  return { page, setPage, totalPages, pageItems, total, pageSize };
}

export function Pagination({ page, totalPages, total, pageSize, onPage, className = '' }) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 pt-4 mt-1 ${className}`}>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Showing <span className="font-semibold text-slate-700 dark:text-slate-200">{from}–{to}</span> of{' '}
        <span className="font-semibold text-slate-700 dark:text-slate-200">{total}</span>
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            onClick={() => onPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/5"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <span className="px-2 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => onPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/5"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Avatar ─────────────────────────────────────────────────────────── */
export function Avatar({ name, size = 'md', src, className = '' }) {
  const sizes = { xs: 'w-7 h-7 text-[10px]', sm: 'w-8 h-8 text-[11px]', md: 'w-9 h-9 text-xs', lg: 'w-12 h-12 text-sm' };
  if (src) {
    return <img src={src} alt={name || ''} className={`${sizes[size]} rounded-full object-cover shrink-0 ${className}`} />;
  }
  const initials = (name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className={`${sizes[size]} rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white font-bold flex items-center justify-center shrink-0 ${className}`}>
      {initials}
    </div>
  );
}

/* ── Progress bar (occupancy, completion, reliability …) ────────────── */
export function ProgressBar({ value = 0, max = 100, tone = 'brand', className = '' }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  const tones = { brand: 'bg-brand-500', green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-red-500', slate: 'bg-slate-400', blue: 'bg-blue-500' };
  return (
    <div className={`h-1.5 w-full rounded-full bg-slate-100 overflow-hidden dark:bg-white/10 ${className}`}>
      <div className={`h-full rounded-full transition duration-500 ${tones[tone] || tones.brand}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ── Page header ────────────────────────────────────────────────────── */
export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
      <div>
        <h1 className="text-[24px] font-bold text-slate-900 tracking-tight dark:text-white">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-1 dark:text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ── Money + dates ──────────────────────────────────────────────────── */
export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
