'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import AccountMenu from '@/components/AccountMenu';
import ThemeQuickToggle from '@/components/ThemeQuickToggle';
import { useAuth } from '@/components/AuthProvider';
import { delay } from './delay';

const LINKS = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#for-skaters', label: 'Skaters' },
  { href: '#for-brands', label: 'Brands' },
];

/**
 * Landing-only nav, styled to match the landing page. Same behaviour as
 * MarketingNav: auth-aware buttons, account menu and the theme toggle (the
 * landing follows the user's light/dark/auto choice).
 */
export default function LandingNav() {
  const { user, ready } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 900) setOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const loggedIn = ready && !!user;

  return (
    <>
      <header className={`sl-nav ${scrolled || open ? 'is-scrolled' : ''}`}>
        <div className="sl-wrap sl-nav-inner">
          <Link href="/" className="sl-logo sl-in" style={delay(0.05)} aria-label="Sesh home">
            sesh<span>.</span>
          </Link>

          <nav className="sl-links sl-in" style={delay(0.15)} aria-label="Main navigation">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href}>
                {l.label}
              </a>
            ))}
          </nav>

          <div className="sl-nav-right sl-in" style={delay(0.25)}>
            <span className="sl-theme">
              <ThemeQuickToggle />
            </span>
            {loggedIn ? (
              <>
                <Link href="/explore" className="sl-btn sl-btn--ghost sl-btn--sm">
                  Open the map
                </Link>
                <AccountMenu />
              </>
            ) : (
              <>
                <Link href="/login" className="sl-text-link">
                  Log in
                </Link>
                <Link href="/signup" className="sl-btn sl-btn--accent sl-btn--sm">
                  Get started
                </Link>
              </>
            )}
            <button
              type="button"
              className="sl-burger"
              aria-expanded={open}
              aria-controls="sl-sheet"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      <div id="sl-sheet" className={`sl-sheet ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} className="sl-sheet-link" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>
            {l.label}
          </a>
        ))}
        <div className="sl-sheet-theme">
          <ThemeQuickToggle />
          <span>Light, dark or auto</span>
        </div>
        <div className="sl-actions">
          {loggedIn ? (
            <Link href="/explore" className="sl-btn sl-btn--accent" tabIndex={open ? 0 : -1}>
              Open the map
              <span className="sl-btn-arrow" aria-hidden="true">
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          ) : (
            <>
              <Link href="/login" className="sl-btn sl-btn--ghost" tabIndex={open ? 0 : -1}>
                Log in
              </Link>
              <Link href="/signup" className="sl-btn sl-btn--accent" tabIndex={open ? 0 : -1}>
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </>
  );
}
