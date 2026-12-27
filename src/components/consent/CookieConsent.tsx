'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  CONSENT_KEY,
  OPEN_SETTINGS_EVENT,
  acceptAll,
  applyConsent,
  listNonEssential,
  needsChoice,
  readConsent,
  rejectNonEssential,
  saveConsent,
} from '@/lib/consent';
import '@/lib/consentCategories';

/**
 * The cookie and storage banner. It renders nothing until it has checked the
 * saved choice in the browser, so the server and the first client render match.
 * It is fixed to the viewport, so it never pushes page content down.
 */
export default function CookieConsent() {
  const [open, setOpen] = useState(false);
  const [hasChoice, setHasChoice] = useState(false);
  const [manage, setManage] = useState(false);
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const categories = listNonEssential();

  useEffect(() => {
    const saved = readConsent();
    // Runs whatever the person allowed on an earlier visit, and nothing else.
    applyConsent(saved);
    setHasChoice(Boolean(saved));
    setDraft(saved?.categories ?? {});
    setOpen(needsChoice(saved));

    function openFromFooter() {
      const current = readConsent();
      openerRef.current = document.activeElement as HTMLElement | null;
      setHasChoice(Boolean(current));
      setDraft(current?.categories ?? {});
      setManage(true);
      setOpen(true);
    }

    // Another tab changed the choice: apply it here too.
    function onStorage(event: StorageEvent) {
      if (event.key !== CONSENT_KEY) return;
      const next = readConsent();
      applyConsent(next);
      setHasChoice(Boolean(next));
      setOpen(needsChoice(next));
    }

    window.addEventListener(OPEN_SETTINGS_EVENT, openFromFooter);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(OPEN_SETTINGS_EVENT, openFromFooter);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Opened by the person: move focus to the heading. When the banner shows by
  // itself, manage is false and focus stays where it was on the page.
  useEffect(() => {
    if (open && manage) headingRef.current?.focus();
  }, [open, manage]);

  function hide() {
    setManage(false);
    setOpen(false);
    // Back to the link that opened it, so keyboard users keep their place.
    openerRef.current?.focus();
    openerRef.current = null;
  }

  function finish() {
    setHasChoice(true);
    hide();
  }

  function onAcceptAll() {
    acceptAll();
    finish();
  }

  function onRejectNonEssential() {
    rejectNonEssential();
    finish();
  }

  function onSaveChoices() {
    saveConsent(draft);
    finish();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && hasChoice) hide();
  }

  if (!open) return null;

  return (
    <section
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-lg rounded-[12px] border bg-surface p-4 shadow-lg lg:inset-x-auto lg:bottom-4 lg:right-4 lg:mx-0 lg:w-[420px]"
    >
      <div className="flex items-start justify-between gap-3">
        <h2
          id={titleId}
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-base font-semibold focus:outline-none"
        >
          Cookies and storage
        </h2>
        {hasChoice && (
          <button
            type="button"
            aria-label="Close cookie settings"
            onClick={hide}
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <p className="mt-1 text-sm text-muted">
        Sesh uses cookies to keep you signed in, and browser storage to remember your
        settings and drafts and to work offline. These are always on.{' '}
        {categories.length > 0
          ? 'Optional features stay off until you allow them.'
          : 'Sesh does not use optional or tracking cookies at the moment.'}{' '}
        <Link href="/privacy" className="text-accent underline-offset-4 hover:underline">
          Privacy Policy
        </Link>
      </p>

      {manage && categories.length > 0 && (
        <fieldset className="mt-4 flex flex-col gap-3">
          <legend className="sr-only">Choose which optional features to allow</legend>
          <div className="flex items-start gap-3 rounded-[10px] bg-surface-elevated p-3">
            <input
              id={`${titleId}-essential`}
              type="checkbox"
              checked
              disabled
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
            <label htmlFor={`${titleId}-essential`} className="text-sm">
              <span className="font-semibold">Essential</span>
              <span className="block text-muted">
                Sign-in, your settings and drafts, and the offline copy of Sesh. Always on.
              </span>
            </label>
          </div>
          {categories.map((category) => (
            <div key={category.id} className="flex items-start gap-3 rounded-[10px] bg-surface-elevated p-3">
              <input
                id={`${titleId}-${category.id}`}
                type="checkbox"
                checked={Boolean(draft[category.id])}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, [category.id]: event.target.checked }))
                }
                className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
              />
              <label htmlFor={`${titleId}-${category.id}`} className="text-sm">
                <span className="font-semibold">{category.label}</span>
                <span className="block text-muted">{category.description}</span>
              </label>
            </div>
          ))}
        </fieldset>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onRejectNonEssential} className="w-full">
          Reject non-essential
        </Button>
        <Button variant="secondary" onClick={onAcceptAll} className="w-full">
          Accept all
        </Button>
      </div>

      {manage && categories.length > 0 ? (
        <Button onClick={onSaveChoices} className="mt-2 w-full">
          Save my choices
        </Button>
      ) : (
        categories.length > 0 && (
          <Button
            variant="ghost"
            onClick={() => {
              setDraft(readConsent()?.categories ?? {});
              setManage(true);
            }}
            className="mt-2 w-full"
          >
            Choose what to allow
          </Button>
        )
      )}
    </section>
  );
}
