import { useEffect, useState } from 'react';
import { BadgeCheck, IndianRupee, KeyRound } from 'lucide-react';

/**
 * Three real-life PG moments that cross-fade with a slow zoom, like a story:
 * the owner gets paid, a tenant pays from her room, a new tenant gets the keys.
 * Each slide carries one small product card that matches the photo.
 *
 * Light on purpose: React state + CSS transitions only (no animation library),
 * pauses when the tab is hidden, and stays on slide 1 for reduced-motion users.
 */
export const STORY = [
  {
    src: '/auth-owner.jpg', wide: '/auth-owner-wide.jpg', pos: '50% 35%',
    alt: 'A PG owner checking rent on his phone',
    icon: BadgeCheck, tone: 'bg-emerald-50 text-emerald-600',
    card: '₹7,500 received', cardSub: 'Room 101 · UPI · receipt sent',
    title: 'Rent, rooms and tenants. All on your phone.',
  },
  {
    src: '/auth-tenant.jpg', wide: '/auth-tenant-wide.jpg', pos: '55% 40%',
    alt: 'A tenant paying rent by UPI from her PG room',
    icon: IndianRupee, tone: 'bg-brand-50 text-brand-600',
    card: 'Rent paid by UPI', cardSub: 'Priya · ₹6,500 · to owner',
    title: 'Tenants pay by UPI. Money comes straight to you.',
  },
  {
    src: '/auth-keys.jpg', wide: '/auth-keys-wide.jpg', pos: '50% 30%',
    alt: 'A PG owner handing room keys to a new tenant',
    icon: KeyRound, tone: 'bg-amber-50 text-amber-600',
    card: 'New tenant added', cardSub: 'Room 204 · Bed B · police form',
    title: 'New tenant? Added in a minute.',
  },
];

const SLIDE_MS = 5500;

export function useStory(count = STORY.length) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let id;
    const start = () => { clearInterval(id); id = setInterval(() => setI((n) => (n + 1) % count), SLIDE_MS); };
    const onVis = () => (document.hidden ? clearInterval(id) : start());
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [count]);
  return [i, setI];
}

/** The stacked, cross-fading photos (fills its positioned parent). */
export function StoryPhotos({ index, wide = false, className = '' }) {
  return (
    <div className={`absolute inset-0 ${className}`}>
      {STORY.map((s, k) => (
        <img
          key={s.src}
          src={wide ? s.wide : s.src}
          alt={k === index ? s.alt : ''}
          aria-hidden={k !== index}
          loading={k === 0 ? 'eager' : 'lazy'}
          style={{ objectPosition: s.pos }}
          className={`kt-story absolute inset-0 h-full w-full object-cover ${k === index ? 'is-on' : ''}`}
        />
      ))}
    </div>
  );
}

/** Thin story-style progress bars; tap one to jump. */
export function StoryBars({ index, onPick, className = '' }) {
  return (
    <div className={`flex gap-1.5 ${className}`}>
      {STORY.map((s, k) => (
        <button key={s.src} type="button" onClick={() => onPick?.(k)} aria-label={`Show photo ${k + 1}`}
          className="group relative h-1 flex-1 overflow-hidden rounded-full bg-white/30">
          <span
            key={k === index ? `on-${index}` : 'off'}
            className={`absolute inset-y-0 left-0 rounded-full bg-white ${k < index ? 'w-full' : k === index ? 'kt-story-bar' : 'w-0'}`}
            style={k === index ? { animationDuration: `${SLIDE_MS}ms` } : undefined}
          />
        </button>
      ))}
    </div>
  );
}

/** The small product card that changes with the photo. */
export function StoryCard({ index, className = '' }) {
  const s = STORY[index];
  const Icon = s.icon;
  return (
    <div className={`rounded-2xl bg-white/95 p-3.5 shadow-[0_18px_40px_-16px_rgba(11,16,24,0.5)] backdrop-blur ${className}`}>
      <div key={index} className="kt-story-card flex items-start gap-2.5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${s.tone}`}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-slate-900">{s.card}</p>
          <p className="truncate text-xs text-slate-500">{s.cardSub}</p>
        </div>
      </div>
    </div>
  );
}
