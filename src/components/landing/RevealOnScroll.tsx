'use client';

import { useEffect } from 'react';

/**
 * Fades in every [data-reveal] element inside .sl once it scrolls into view.
 * Elements are only hidden after this runs (via .sl-js), so the page is fully
 * visible without JavaScript.
 */
export default function RevealOnScroll() {
  useEffect(() => {
    const root = document.querySelector('.sl');
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));

    if (!('IntersectionObserver' in window)) return;
    root.classList.add('sl-js');

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
    );
    items.forEach((el) => io.observe(el));

    return () => {
      io.disconnect();
      root.classList.remove('sl-js');
    };
  }, []);

  return null;
}
