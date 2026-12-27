'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createPortal } from 'react-dom';
import { Compass, EyeOff, Flame, MapPin, Plus, Sparkles, Users, X, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { START_TOUR_EVENT, clearTourPending, isTourPending } from '@/lib/tour';
import { cn } from '@/lib/utils';

interface TourStep {
  title: string;
  body: string;
  icon: LucideIcon;
  /** Value of a data-tour attribute to spotlight, if the step points at something. */
  target?: string;
}

const STEPS: TourStep[] = [
  {
    title: 'Welcome to Sesh',
    body: "Here's a quick tour of how to find a session and link up with other skaters. It takes under a minute, and you can skip it anytime.",
    icon: Sparkles,
  },
  {
    title: 'Find a spot on the map',
    body: 'Every pin is a skate spot in Lagos. The number on a pin is how many skaters are there right now. Tap a pin, or search for a spot by name, to open it.',
    icon: Compass,
    target: 'tab-explore',
  },
  {
    title: 'Start or join a session',
    body: "At a spot? Tap Start to kick off a session, or open the spot and tap Join session. Sesh checks you're actually there, so live counts stay honest.",
    icon: Users,
    target: 'start-session',
  },
  {
    title: 'Check the heatmap',
    body: 'The heatmap shows where the scene is busiest across the city, so you can pick the spot with the most going on.',
    icon: Flame,
    target: 'tab-heatmap',
  },
  {
    title: 'Add a missing spot',
    body: "Know a spot that isn't on the map? Add it with photos, obstacles and notes. Once it's reviewed, everyone can find it.",
    icon: Plus,
    target: 'tab-add',
  },
  {
    title: 'Go ghost when you want',
    body: "Ghost mode hides you from every live session. Tap it again when you're happy to show up.",
    icon: EyeOff,
    target: 'ghost-toggle',
  },
  {
    title: "You're all set",
    body: 'Tip: turn on auto-join in Settings to join a session automatically when you arrive at a spot. You can replay this tour from Settings too.',
    icon: MapPin,
  },
];

const PAD = 6;
const GAP = 14;

/** Returns the first visible element carrying data-tour={name}. */
function findTarget(name: string): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`);
  for (const node of Array.from(nodes)) {
    const r = node.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return node;
  }
  return null;
}

export default function WelcomeTour() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const nextRef = useRef<HTMLButtonElement | null>(null);

  const onMap = pathname === '/explore';

  // Opens once the map has had a moment to load, only for a pending tour.
  useEffect(() => {
    if (!user || !onMap || open) return;
    const tryOpen = () => {
      if (isTourPending()) {
        setStep(0);
        setOpen(true);
      }
    };
    const timer = window.setTimeout(tryOpen, 900);
    window.addEventListener(START_TOUR_EVENT, tryOpen);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(START_TOUR_EVENT, tryOpen);
    };
  }, [user, onMap, open]);

  // Leaving the map mid-tour ends it, so it never covers another page.
  useEffect(() => {
    if (open && !onMap) setOpen(false);
  }, [open, onMap]);

  const finish = useCallback(() => {
    clearTourPending();
    setOpen(false);
  }, []);

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  // Track the spotlighted element as the page lays out or resizes.
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const el = current.target ? findTarget(current.target) : null;
      setRect(el ? el.getBoundingClientRect() : null);
    };
    measure();
    // The tab bar animates in, so measure again once it has settled.
    const late = window.setTimeout(measure, 400);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, current]);

  useEffect(() => {
    if (!open) return;
    nextRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
      else if (e.key === 'ArrowRight') setStep((s) => Math.min(s + 1, STEPS.length - 1));
      else if (e.key === 'ArrowLeft') setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step, finish]);

  if (!open || typeof document === 'undefined') return null;

  // Put the card on the side of the target with more room; centre it otherwise.
  let cardStyle: React.CSSProperties;
  if (rect && viewport.h) {
    const below = rect.top + rect.height / 2 < viewport.h / 2;
    cardStyle = below
      ? { top: Math.min(rect.bottom + PAD + GAP, viewport.h - 260) }
      : { bottom: Math.max(viewport.h - rect.top + PAD + GAP, 16) };
  } else {
    cardStyle = { top: '50%', transform: 'translateY(-50%)' };
  }

  const Icon = current.icon;

  return createPortal(
    <div className="fixed inset-0 z-[100]" role="presentation">
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-full ring-2 ring-accent transition-all duration-300 ease-out"
          style={{
            left: rect.left - PAD,
            top: rect.top - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.6)',
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-black/60 animate-fade-in" />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sesh-tour-title"
        aria-describedby="sesh-tour-body"
        className="fixed inset-x-0 mx-auto w-[min(92vw,380px)] rounded-[20px] border bg-surface p-5 text-foreground shadow-2xl transition-[top,bottom] duration-300 ease-out"
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <button
            type="button"
            onClick={finish}
            aria-label="Close tour"
            className="-mr-1 -mt-1 flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 id="sesh-tour-title" className="mt-3 font-display text-xl font-bold leading-tight">
          {current.title}
        </h2>
        <p id="sesh-tour-body" className="mt-2 text-sm leading-relaxed text-muted">
          {current.body}
        </p>

        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`} role="img">
            {STEPS.map((s, i) => (
              <span
                key={s.title}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300',
                  i === step ? 'w-5 bg-accent' : 'w-1.5 bg-border'
                )}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="min-h-[40px] rounded-full px-3 text-sm font-medium text-muted hover:text-foreground"
              >
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                className="min-h-[40px] rounded-full px-3 text-sm font-medium text-muted hover:text-foreground"
              >
                Skip
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={() => (last ? finish() : setStep((s) => s + 1))}
              className="min-h-[40px] rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground hover:opacity-90"
            >
              {last ? 'Start exploring' : step === 0 ? 'Show me' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
