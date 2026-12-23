'use client';

import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * Remembers whether a floating map panel is collapsed, keyed per panel.
 * Storage can be blocked or empty (private windows), so reads are guarded
 * and the panel simply starts open when it is unavailable.
 */
export function usePanelCollapsed(key: string) {
  const storageKey = `sesh-panel-collapsed:${key}`;
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(storageKey) === '1');
    } catch {
      // storage unavailable; leave the panel open
    }
  }, [storageKey]);

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(storageKey, next ? '1' : '0');
      } catch {
        // ignore; the panel still collapses for this visit
      }
      return next;
    });
  };

  return { collapsed, toggle };
}

/**
 * Chevron button that collapses a floating map panel down to its header.
 * Points up while collapsed, down while open.
 */
export function PanelCollapseToggle({
  collapsed,
  onToggle,
  controls,
  label,
}: {
  collapsed: boolean;
  onToggle: () => void;
  /** id, or space-separated ids, of the region(s) this hides */
  controls: string;
  /** what the panel is, for the screen-reader label */
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!collapsed}
      aria-controls={controls}
      aria-label={collapsed ? `Expand ${label}` : `Collapse ${label}`}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-surface text-muted transition-colors duration-fast press-scale hover:text-foreground"
    >
      <ChevronDown
        className={`h-5 w-5 transition-transform duration-normal ${collapsed ? 'rotate-180' : ''}`}
        aria-hidden="true"
      />
    </button>
  );
}
