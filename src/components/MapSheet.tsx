'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { cn } from '@/lib/utils';

export type SheetSnap = 'peek' | 'half' | 'full';
const ORDER: SheetSnap[] = ['peek', 'half', 'full'];

/** Remembers how far a map sheet was open, per page. */
export function useSheetSnap(key: string) {
  const storageKey = `sesh-sheet:${key}`;
  const [snap, setSnapState] = useState<SheetSnap>('half');

  useEffect(() => {
    try {
      // 'full' is not restored: it would open the page with the map covered.
      if (window.localStorage.getItem(storageKey) === 'peek') setSnapState('peek');
    } catch {
      // storage unavailable; start half open
    }
  }, [storageKey]);

  const setSnap = useCallback(
    (next: SheetSnap) => {
      setSnapState(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // ignore; the sheet still moves for this visit
      }
    },
    [storageKey]
  );

  return { snap, setSnap };
}

/**
 * The panel over a full-screen map. On phones it is a bottom sheet you drag
 * between three heights by its header; on desktop it is a fixed left column.
 *
 * It publishes its height as --sheet-height on its parent, so the map buttons
 * can sit just above it.
 */
export default function MapSheet({
  label,
  snap,
  onSnapChange,
  header,
  children,
  panelRef,
  hidden = false,
}: {
  label: string;
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  header: React.ReactNode;
  children: React.ReactNode;
  panelRef: RefObject<HTMLElement>;
  /** Fades the sheet out while a dialog is open over it. */
  hidden?: boolean;
}) {
  const headerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ y: number; height: number; at: number; moved: boolean } | null>(null);
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const [headerHeight, setHeaderHeight] = useState(96);

  useEffect(() => {
    const panel = panelRef.current;
    const head = headerRef.current;
    if (!panel || !head || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      setHeaderHeight(head.offsetHeight);
      const parent = panel.parentElement;
      // Half open is as high as the buttons ride; above that they'd leave the screen.
      const bottom = window.innerHeight - panel.getBoundingClientRect().bottom;
      const lift = Math.min(panel.offsetHeight, window.innerHeight * 0.55) + Math.max(bottom, 0);
      parent?.style.setProperty('--sheet-height', `${Math.round(lift)}px`);
    });
    observer.observe(panel);
    observer.observe(head);
    return () => observer.disconnect();
  }, [panelRef]);

  function heightFor(target: SheetSnap): number {
    // Same three heights as .map-sheet in globals.css.
    if (target === 'peek') return headerHeight + 80;
    return target === 'half' ? window.innerHeight * 0.52 : window.innerHeight - 96;
  }

  function onPointerDown(e: React.PointerEvent) {
    if (window.matchMedia('(min-width: 1024px)').matches) return;
    // Buttons in the header keep working; the drag only starts off them.
    if ((e.target as HTMLElement).closest('button:not([data-sheet-handle]), a, input')) return;
    dragRef.current = {
      y: e.clientY,
      height: panelRef.current?.offsetHeight ?? 0,
      at: performance.now(),
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag) return;
    const dy = drag.y - e.clientY;
    if (!drag.moved && Math.abs(dy) < 6) return;
    drag.moved = true;
    setDragHeight(Math.min(Math.max(drag.height + dy, heightFor('peek')), heightFor('full')));
  }

  function onPointerUp(e: React.PointerEvent) {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (!drag.moved) {
      cycle();
      return;
    }
    const dy = drag.y - e.clientY;
    const speed = dy / Math.max(performance.now() - drag.at, 1);
    const end = drag.height + dy;
    const nearest = ORDER.reduce((best, s) =>
      Math.abs(heightFor(s) - end) < Math.abs(heightFor(best) - end) ? s : best
    );
    const from = ORDER.indexOf(snap);
    // A quick flick moves one step even if it didn't travel far.
    const flicked =
      Math.abs(speed) > 0.5 && nearest === snap
        ? ORDER[Math.min(Math.max(from + Math.sign(speed), 0), ORDER.length - 1)]
        : nearest;
    onSnapChange(flicked);
    setDragHeight(null);
  }

  function cycle() {
    onSnapChange(snap === 'half' ? 'full' : 'half');
  }

  return (
    <aside
      ref={panelRef}
      aria-label={label}
      aria-hidden={hidden}
      className={cn(
        'map-sheet absolute inset-x-0 bottom-0 z-10 flex flex-col overflow-hidden rounded-t-[28px] border-t bg-surface shadow-xl',
        'lg:inset-x-auto lg:bottom-6 lg:left-6 lg:top-24 lg:w-[400px] lg:rounded-[28px] lg:border',
        dragHeight === null && 'is-settled',
        hidden && 'pointer-events-none opacity-0'
      )}
      data-snap={snap}
      style={
        {
          '--sheet-peek': `${headerHeight}px`,
          ...(dragHeight === null ? {} : { '--sheet-drag': `${dragHeight}px` }),
        } as React.CSSProperties
      }
    >
      <div
        ref={headerRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          dragRef.current = null;
          setDragHeight(null);
        }}
        className="shrink-0 touch-none select-none px-5 pb-4 lg:touch-auto lg:select-auto lg:pt-5"
      >
        <button
          type="button"
          data-sheet-handle
          // Pointer taps are handled by the drag code above, so this covers keyboards.
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              cycle();
            } else if (e.key === 'ArrowUp') {
              onSnapChange(ORDER[Math.min(ORDER.indexOf(snap) + 1, 2)]);
            } else if (e.key === 'ArrowDown') {
              onSnapChange(ORDER[Math.max(ORDER.indexOf(snap) - 1, 0)]);
            }
          }}
          aria-label={snap === 'full' ? 'Make this panel smaller' : 'Make this panel bigger'}
          aria-expanded={snap !== 'peek'}
          className="mx-auto flex h-6 w-20 items-center justify-center rounded-full lg:hidden"
        >
          <span className="h-1 w-9 rounded-full bg-foreground/20" />
        </button>
        {header}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t px-5 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 lg:pb-5">
        {children}
      </div>
    </aside>
  );
}
