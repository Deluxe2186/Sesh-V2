'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';

/*
 * Hero visual: a Sesh deck (underside graphic, trucks, wheels) with paper
 * stickers and a taped "spot" card that slowly flips through a few Lagos spots.
 */
const SPOTS = [
  { name: 'Stadium ledges', area: 'Surulere', obstacles: 'Stairs, ledge, rail' },
  { name: 'Maryland bridge', area: 'Maryland', obstacles: 'Bank, gap, ledge' },
  { name: 'The skatepark', area: 'Lagos Island', obstacles: 'Bowl, ramp, rail' },
  { name: 'Gap run', area: 'Lekki', obstacles: 'Gap, stairs, bank' },
  { name: 'Train station', area: 'Ebute Metta', obstacles: 'Stairs, gap, manual pad' },
  { name: 'Ogba spot', area: 'Ogba', obstacles: 'Stairs, rail, bank' },
];

const CYCLE_MS = 5000;

function Truck({ y }: { y: number }) {
  return (
    <g>
      {/* wheels */}
      {[14, 206].map((x) => (
        <g key={x}>
          <rect x={x} y={y - 32} width="40" height="64" rx="16" fill="#f4f2ec" stroke="#cfcabd" strokeWidth="2" />
          <rect x={x + 14} y={y - 32} width="12" height="64" fill="#e6e1d6" />
        </g>
      ))}
      {/* hanger + axle */}
      <rect x="44" y={y - 12} width="172" height="24" rx="12" fill="#c9c8c2" stroke="#8f8e88" strokeWidth="1.5" />
      {/* baseplate */}
      <rect x="92" y={y - 30} width="76" height="60" rx="9" fill="#1c1c1b" />
      <circle cx="130" cy={y} r="9" fill="#3a3a38" />
      {[
        [102, y - 20],
        [158, y - 20],
        [102, y + 20],
        [158, y + 20],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.2" fill="#8a8a86" />
      ))}
    </g>
  );
}

export default function SkateStage() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % SPOTS.length), CYCLE_MS);
    return () => window.clearInterval(id);
  }, []);

  const spot = SPOTS[active];

  return (
    <div className="sl-stage sl-in">
      <span className="sl-halftone" aria-hidden="true" />

      <svg className="sl-deck" viewBox="0 0 260 820" aria-hidden="true">
        <defs>
          <clipPath id="sl-deck-clip">
            <rect x="30" y="10" width="200" height="800" rx="100" />
          </clipPath>
          <pattern id="sl-deck-dots" width="13" height="13" patternUnits="userSpaceOnUse">
            <circle cx="6.5" cy="6.5" r="4.2" fill="#0b0b0a" />
          </pattern>
          <linearGradient id="sl-deck-fade" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.38" stopColor="#000" />
          </linearGradient>
          <mask id="sl-deck-mask">
            <rect x="0" y="0" width="260" height="820" fill="url(#sl-deck-fade)" />
          </mask>
        </defs>

        <g className="sl-deck-float">
          <g clipPath="url(#sl-deck-clip)">
            <rect x="30" y="10" width="200" height="800" fill="#ff5a1f" />
            {/* halftone fade from the tail */}
            <rect x="30" y="10" width="200" height="800" fill="url(#sl-deck-dots)" mask="url(#sl-deck-mask)" opacity="0.9" />
            {/* nose stripes */}
            <rect x="30" y="196" width="200" height="10" fill="#0b0b0a" />
            <rect x="30" y="214" width="200" height="4" fill="#0b0b0a" />
            <text
              className="sl-deck-text"
              x="130"
              y="420"
              transform="rotate(-90 130 420)"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="168"
              fill="#0b0b0a"
            >
              sesh<tspan fill="#f4f2ec">.</tspan>
            </text>
            <text
              x="130"
              y="182"
              textAnchor="middle"
              fontSize="14"
              fontWeight="700"
              letterSpacing="4"
              fill="#0b0b0a"
              fontFamily="var(--sl-body)"
            >
              LAGOS · NG
            </text>
          </g>
          {/* deck edge */}
          <rect x="30" y="10" width="200" height="800" rx="100" fill="none" stroke="#0b0b0a" strokeOpacity="0.35" strokeWidth="3" />
          <Truck y={118} />
          <Truck y={702} />
        </g>
      </svg>

      <span className="sl-sticker" style={{ left: '2%', top: '9%', '--rot': '-8deg' } as CSSProperties} aria-hidden="true">
        Lagos skate scene
      </span>
      <span className="sl-sticker sl-sticker--round" style={{ right: '3%', top: '16%', '--rot': '12deg' } as CSSProperties} aria-hidden="true">
        Built
        <br />
        in Lagos
      </span>

      <Link href="/explore" className="sl-spotcard" aria-label={`See spots on the map, like ${spot.name} in ${spot.area}`}>
        <p className="sl-spotcard-label">
          Spot {String(active + 1).padStart(2, '0')} / {String(SPOTS.length).padStart(2, '0')}
        </p>
        <div key={active} className="sl-spotcard-swap">
          <p className="sl-spotcard-title">{spot.name}</p>
          <p className="sl-spotcard-meta">
            {spot.area} · {spot.obstacles}
          </p>
        </div>
        <div className="sl-spotcard-foot">
          <span className="sl-pips" aria-hidden="true">
            {SPOTS.map((s, i) => (
              <span key={s.name} className={i === active ? 'is-on' : ''} />
            ))}
          </span>
          <span className="sl-spotcard-go">
            See spots <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
      </Link>
    </div>
  );
}
