'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import SeshLoader from '@/components/SeshLoader';

/** One loop of the kickflip animation: 27 frames of 60ms. */
const LOOP_MS = 27 * 60;
/** Never hold the screen longer than this, even if the animation is slow to arrive. */
const MAX_WAIT_MS = 8000;
const FADE_MS = 250;
/** Where the landing page's map links go. */
const MAP_PATH = '/explore';

const ATTR = 'data-splash';

/** The first url(...) in the loader's background: the animation, or the still with reduced motion on. */
function loaderImage(el: Element | null): string | null {
  if (!el) return null;
  const match = getComputedStyle(el).backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
  return match ? match[1] : null;
}

/**
 * Calls back once the animation has played one full loop, counted from when its
 * image finished loading (on a slow connection that is after the page appears).
 * With reduced motion on there is only a still frame, so it calls back at once.
 *
 * On a refresh the splash is on screen from the first paint, so the image's own
 * load time is when it started playing. When the splash is switched on later
 * (the map link), the image may have loaded long before, so the loop is counted
 * from now, or from when the image arrives.
 */
function afterOneLoop(el: Element | null, done: () => void, shownNow = false): () => void {
  const src = loaderImage(el);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!src || reduced) {
    done();
    return () => {};
  }
  let timer: number | undefined;
  const loopFrom = (loadedAt: number) => {
    timer = window.setTimeout(done, Math.max(0, loadedAt + LOOP_MS - performance.now()));
  };
  const entry = shownNow
    ? undefined
    : (performance.getEntriesByName(new URL(src, location.href).href).at(-1) as
        | PerformanceResourceTiming
        | undefined);
  const img = new Image();
  if (entry && entry.responseEnd > 0) {
    loopFrom(entry.responseEnd);
  } else {
    img.onload = img.onerror = () => loopFrom(performance.now());
    img.src = src;
    if (img.complete) loopFrom(performance.now());
  }
  const cap = window.setTimeout(done, MAX_WAIT_MS);
  return () => {
    window.clearTimeout(timer);
    window.clearTimeout(cap);
    img.onload = img.onerror = null;
  };
}

/**
 * A full-screen loading screen that plays the kickflip once before anything
 * else shows. It covers the page on a refresh and when the installed app is
 * opened from the home screen (both switched on before the first paint by the
 * script in the root layout), and when the map is opened from the landing
 * page. Every other load and navigation is left alone.
 *
 * It is always in the page but hidden unless <html> has data-splash, so it
 * shows on the very first paint without waiting for JavaScript. If JavaScript
 * never runs, a CSS fallback in globals.css fades it out after a few seconds.
 */
export default function SplashScreen() {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  // The map was opened from the landing page and we are waiting for it.
  const pending = useRef<{ loopDone: boolean } | null>(null);
  const cancel = useRef<() => void>(() => {});

  const hide = () => {
    const el = ref.current;
    if (!el) return;
    el.classList.add('sesh-splash-out');
    window.setTimeout(() => {
      document.documentElement.removeAttribute(ATTR);
      el.classList.remove('sesh-splash-out');
    }, FADE_MS);
  };

  // A refresh: the root layout's script has already switched the splash on.
  useEffect(() => {
    if (!document.documentElement.hasAttribute(ATTR)) return;
    cancel.current = afterOneLoop(ref.current?.querySelector('.sesh-kickflip') ?? null, hide);
    return () => cancel.current();
  }, []);

  // Opening the map from the landing page: show the splash on the click itself,
  // before the map page has started to load.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (location.pathname !== '/' || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // opening in a new tab
      const a = (e.target as Element | null)?.closest('a');
      if (!a || (a.target && a.target !== '_self')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname !== MAP_PATH) return;

      document.documentElement.setAttribute(ATTR, '');
      pending.current = { loopDone: false };
      cancel.current();
      cancel.current = afterOneLoop(ref.current?.querySelector('.sesh-kickflip') ?? null, () => {
        if (!pending.current) return;
        pending.current.loopDone = true;
        // Hide only once the map page is the one on screen.
        if (location.pathname === MAP_PATH) {
          pending.current = null;
          hide();
        }
      }, true);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // The loop finished before the map page arrived: hide as soon as it does.
  useEffect(() => {
    if (pathname === MAP_PATH && pending.current?.loopDone) {
      pending.current = null;
      hide();
    }
  }, [pathname]);

  return (
    <div ref={ref} className="sesh-splash" aria-hidden="true">
      <SeshLoader fullScreen />
    </div>
  );
}
