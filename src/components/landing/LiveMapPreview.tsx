'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

/*
 * A drawn preview of the live map, not real data. Positions are the areas'
 * real lat/lng projected onto a 600 x 540 box (lng 3.30-3.52, lat 6.42-6.68),
 * so the layout reads as Lagos to anyone who skates there.
 */
type PreviewSpot = {
  area: string;
  spot: string;
  obstacles: string;
  skaters: number;
  x: number;
  y: number;
  heat: number; // 0-1, size of the glow
  labelSide?: 'left' | 'right';
};

const SPOTS: PreviewSpot[] = [
  { area: 'Surulere', spot: 'Stadium ledges', obstacles: 'Stairs · Ledge · Rail', skaters: 6, x: 153, y: 371, heat: 0.95, labelSide: 'left' },
  { area: 'Lagos Island', spot: 'The skatepark', obstacles: 'Bowl · Ramp · Rail', skaters: 9, x: 262, y: 474, heat: 1 },
  { area: 'Yaba', spot: 'Ramp lot', obstacles: 'Ramp · Bank · Flatground', skaters: 4, x: 218, y: 343, heat: 0.7 },
  { area: 'Maryland', spot: 'Under the bridge', obstacles: 'Bank · Gap · Ledge', skaters: 3, x: 196, y: 199, heat: 0.55, labelSide: 'left' },
  { area: 'Lekki', spot: 'Gap run', obstacles: 'Gap · Stairs · Bank', skaters: 5, x: 518, y: 498, heat: 0.75, labelSide: 'left' },
  { area: 'Ogba', spot: 'Ogba spot', obstacles: 'Stairs · Rail · Bank', skaters: 2, x: 93, y: 58, heat: 0.4 },
  { area: 'Ebute Metta', spot: 'Train station', obstacles: 'Stairs · Gap · Manual pad', skaters: 3, x: 229, y: 411, heat: 0.5 },
];

const CYCLE_MS = 2800;

export default function LiveMapPreview() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % SPOTS.length);
    }, CYCLE_MS);
    return () => window.clearInterval(id);
  }, []);

  const current = SPOTS[active];

  return (
    <Link href="/explore" className="sl-map sl-in" style={{ display: 'block' }} aria-label="Open the live map of Lagos skate spots">
      <svg className="sl-map-svg" viewBox="-120 -64 840 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="sl-heat-grad">
            <stop offset="0%" stopColor="#ff5a1f" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#ff5a1f" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ff5a1f" stopOpacity="0" />
          </radialGradient>
          <pattern id="sl-water" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="8" height="8" fill="#0b0b0a" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(244,242,236,0.05)" strokeWidth="1" />
          </pattern>
          <pattern id="sl-dots" width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.9" fill="rgba(244,242,236,0.09)" />
          </pattern>
        </defs>

        {/* land texture */}
        <rect x="-120" y="-64" width="840" height="760" fill="url(#sl-dots)" />

        {/* Lagos Lagoon and the Atlantic */}
        <path
          d="M300 150 C 360 140, 430 170, 500 160 S 720 170, 720 170 L 720 440 C 600 432, 540 452, 470 450 C 420 445, 400 420, 350 425 C 310 430, 290 410, 280 380 C 270 345, 290 320, 285 285 C 280 245, 260 215, 270 190 C 278 170, 285 155, 300 150 Z"
          fill="url(#sl-water)"
          stroke="rgba(244,242,236,0.18)"
          strokeWidth="1"
        />
        <path d="M-120 518 L0 520 C 120 505, 220 530, 330 512 S 520 520, 720 512 L 720 696 L -120 696 Z" fill="url(#sl-water)" stroke="rgba(244,242,236,0.18)" strokeWidth="1" />

        <text className="sl-map-label" x="470" y="300" textAnchor="middle" style={{ fontStyle: 'italic', opacity: 0.7 }}>
          Lagos Lagoon
        </text>

        {/* main roads */}
        <g fill="none" stroke="rgba(244,242,236,0.16)" strokeWidth="1.4" strokeLinecap="round">
          {/* Ikorodu Road */}
          <path d="M60 20 C 110 110, 170 160, 200 240 S 215 320, 220 345" />
          {/* Third Mainland Bridge */}
          <path d="M215 300 C 245 330, 255 380, 260 470" strokeDasharray="5 6" />
          {/* Agege Motor Road */}
          <path d="M20 160 C 80 210, 120 280, 150 370" />
          {/* Lekki-Epe */}
          <path d="M262 474 C 330 470, 420 485, 600 470" />
          {/* Funsho Williams / Western Ave */}
          <path d="M0 330 C 80 345, 130 360, 153 371 S 200 400, 229 411" />
        </g>
        <g fill="none" stroke="rgba(244,242,236,0.07)" strokeWidth="1">
          <path d="M0 90 C 120 80, 200 110, 300 95" />
          <path d="M40 260 C 120 250, 170 270, 270 255" />
          <path d="M90 0 L 120 540" />
          <path d="M0 440 C 80 430, 160 445, 240 432" />
        </g>

        {/* heat glows */}
        {SPOTS.map((s, i) => (
          <circle
            key={`h-${s.area}`}
            className="sl-heat"
            cx={s.x}
            cy={s.y}
            r={34 + s.heat * 58}
            fill="url(#sl-heat-grad)"
            style={{ animationDelay: `${i * -0.7}s` }}
          />
        ))}

        {/* spots */}
        {SPOTS.map((s, i) => {
          const isActive = i === active;
          const left = s.labelSide === 'left';
          return (
            <g key={s.area} className={`sl-spot ${isActive ? 'is-active' : ''}`}>
              <circle className="sl-spot-ring" cx={s.x} cy={s.y} r="10" />
              <circle className="sl-spot-core" cx={s.x} cy={s.y} r={isActive ? 6 : 4} />
              <text
                className={`sl-map-label ${isActive ? 'is-active' : ''}`}
                x={left ? s.x - 14 : s.x + 14}
                y={s.y + 4}
                textAnchor={left ? 'end' : 'start'}
              >
                {s.area}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="sl-map-top">
        <span className="sl-chip">
          <span className="sl-dot" aria-hidden="true" />
          Lagos · live map
        </span>
        <span className="sl-chip">Preview</span>
      </div>

      <div className="sl-card">
        <span key={`c-${active}`} className="sl-card-count sl-card-swap" aria-hidden="true">
          {current.skaters}
        </span>
        <div key={`b-${active}`} className="sl-card-body sl-card-swap">
          <p className="sl-card-title">
            {current.area} · {current.spot}
          </p>
          <p className="sl-card-meta">
            {current.skaters} skating now · {current.obstacles}
          </p>
        </div>
        <span className="sl-card-go" aria-hidden="true">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}
