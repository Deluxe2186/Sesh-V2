'use client';

import { useEffect, useRef } from 'react';

/**
 * Words light up from grey to white in reading order as the block scrolls
 * through the viewport. Words wrapped in *asterisks* light up in the accent.
 */
export default function ManifestoFill({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);

  const words = text.split(/\s+/).map((raw) => {
    const accent = raw.startsWith('*');
    return { word: raw.replace(/\*/g, ''), accent };
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const spans = Array.from(el.querySelectorAll<HTMLSpanElement>('.sl-word'));

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      spans.forEach((s) => s.classList.add('is-lit'));
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the block's top hits 85% of the viewport, 1 when its bottom reaches 45%.
      const start = vh * 0.85;
      const end = vh * 0.45;
      const progress = (start - rect.top) / (start - end + rect.height);
      const lit = Math.round(Math.min(1, Math.max(0, progress)) * spans.length);
      spans.forEach((s, i) => s.classList.toggle('is-lit', i < lit));
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <p ref={ref} className="sl-manifesto-text">
      {words.map(({ word, accent }, i) => (
        <span key={i}>
          <span className={`sl-word${accent ? ' is-accent' : ''}`}>{word}</span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}
