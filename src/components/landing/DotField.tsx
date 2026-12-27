'use client';

import { useEffect, useRef } from 'react';

/**
 * Halftone dot field behind the final "See you at the sesh." section. Dots swell, darken and lean
 * away from the pointer (or a finger on touch screens). With no pointer, a
 * soft halo drifts slowly on its own so the section still feels alive on
 * phones. Colours are read from the theme tokens, so it works in light and
 * dark. Only animates while on screen; static with reduced motion.
 */

function parseColor(value: string, fallback: [number, number, number]): [number, number, number] {
  const v = value.trim();
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = v.match(/rgba?\(([^)]+)\)/i);
  if (rgb) {
    const [r, g, b] = rgb[1].split(',').map((p) => parseFloat(p));
    if ([r, g, b].every((c) => Number.isFinite(c))) return [r, g, b];
  }
  return fallback;
}

export default function DotField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const section = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !section || !ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let gap = 20;
    let ink: [number, number, number] = [17, 17, 17];
    let accent: [number, number, number] = [255, 90, 31];
    let dark = false;

    // halo position (smoothed) and strength
    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let amp = 0.6;
    let targetAmp = 0.6;
    let pointerInside = false;

    let raf = 0;
    let visible = false;

    const readColors = () => {
      const cs = getComputedStyle(section);
      ink = parseColor(cs.getPropertyValue('--sl-ink'), ink);
      accent = parseColor(cs.getPropertyValue('--sl-accent'), accent);
      dark = document.documentElement.getAttribute('data-theme') === 'dark';
    };

    const resize = () => {
      const rect = section.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gap = w < 640 ? 16 : 20;
      if (!x && !y) {
        x = tx = w * 0.5;
        y = ty = h * 0.5;
      }
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const R = Math.max(170, Math.min(340, Math.min(w, h) * 0.45));
      const maxR = gap * 0.4;
      const baseA = dark ? 0.12 : 0.11;
      const peakA = dark ? 0.32 : 0.26;
      const hot: Array<[number, number, number]> = [];

      ctx.fillStyle = `rgb(${ink[0]}, ${ink[1]}, ${ink[2]})`;
      const offset = gap / 2;
      for (let py = offset; py < h; py += gap) {
        for (let px = offset; px < w; px += gap) {
          const dx = px - x;
          const dy = py - y;
          const d = Math.hypot(dx, dy);
          const k = Math.max(0, 1 - d / R);
          const f = k * k * (3 - 2 * k) * amp; // smoothstep falloff
          const r = 0.9 + f * maxR;
          const push = d > 0 ? (f * 7) / d : 0;
          const cx = px + dx * push;
          const cy = py + dy * push;

          ctx.globalAlpha = baseA + f * (peakA - baseA);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();

          if (f > 0.8) hot.push([cx, cy, r]);
        }
      }

      // the very centre of the halo picks up the brand orange
      if (hot.length) {
        ctx.fillStyle = `rgb(${accent[0]}, ${accent[1]}, ${accent[2]})`;
        ctx.globalAlpha = dark ? 0.3 : 0.24;
        for (const [cx, cy, r] of hot) {
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      if (!pointerInside) {
        // idle drift: a slow figure-of-eight across the section
        tx = w * (0.5 + 0.3 * Math.sin(now * 0.00022));
        ty = h * (0.5 + 0.26 * Math.sin(now * 0.00031 + 1.3));
      }
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      amp += (targetAmp - amp) * 0.08;
      draw();
      raf = visible ? requestAnimationFrame(tick) : 0;
    };

    const start = () => {
      if (!raf && visible && !reduce) raf = requestAnimationFrame(tick);
    };

    const setTarget = (clientX: number, clientY: number) => {
      const rect = section.getBoundingClientRect();
      tx = clientX - rect.left;
      ty = clientY - rect.top;
      pointerInside = true;
      targetAmp = 1;
    };

    const onPointerMove = (e: PointerEvent) => setTarget(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) setTarget(t.clientX, t.clientY);
    };
    const onLeave = () => {
      pointerInside = false;
      targetAmp = 0.6;
    };

    readColors();
    resize();
    draw();

    // Older iPhones have neither observer. This is decoration, so go without
    // rather than crash the landing page.
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            draw();
          })
        : null;
    ro?.observe(section);

    const themeObserver = new MutationObserver(() => {
      readColors();
      draw();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) start();
          })
        : null;
    io?.observe(section);

    if (!reduce) {
      section.addEventListener('pointermove', onPointerMove);
      section.addEventListener('pointerleave', onLeave);
      section.addEventListener('touchmove', onTouchMove, { passive: true });
      section.addEventListener('touchend', onLeave);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      themeObserver.disconnect();
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onLeave);
      section.removeEventListener('touchmove', onTouchMove);
      section.removeEventListener('touchend', onLeave);
    };
  }, []);

  return <canvas ref={ref} className="sl-dotfield" aria-hidden="true" />;
}
