'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpRight, MapPin } from 'lucide-react';

/*
 * A drawn preview of the map, not real data. Positions are the areas' real
 * lat/lng projected onto a 600 x 540 box (lng 3.30-3.52, lat 6.42-6.68), so
 * the layout reads as Lagos to anyone who skates there. Colours come from
 * classes in landing.css so the map follows the light/dark theme.
 */
type PreviewSpot = {
  area: string;
  spot: string;
  obstacles: string;
  x: number;
  y: number;
  heat: number; // 0-1, size of the glow
  labelSide?: 'left' | 'right';
};

const SPOTS: PreviewSpot[] = [
  { area: 'Surulere', spot: 'Stadium ledges', obstacles: 'Stairs, ledge, rail', x: 153, y: 371, heat: 0.95, labelSide: 'left' },
  { area: 'Lagos Island', spot: 'The skatepark', obstacles: 'Bowl, ramp, rail', x: 262, y: 474, heat: 1 },
  { area: 'Maryland', spot: 'Maryland bridge', obstacles: 'Bank, gap, ledge', x: 196, y: 199, heat: 0.55, labelSide: 'left' },
  { area: 'Lekki', spot: 'Gap run', obstacles: 'Gap, stairs, bank', x: 518, y: 498, heat: 0.75, labelSide: 'left' },
  { area: 'Ogba', spot: 'Ogba spot', obstacles: 'Stairs, rail, bank', x: 93, y: 58, heat: 0.4 },
  { area: 'Ebute Metta', spot: 'Train station', obstacles: 'Stairs, gap, manual pad', x: 229, y: 411, heat: 0.5 },
];

const CYCLE_MS = 5000;

export default function LiveMapPreview() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % SPOTS.length), CYCLE_MS);
    return () => window.clearInterval(id);
  }, []);

  const current = SPOTS[active];

  return (
    <Link href="/explore" className="sl-map sl-in" aria-label="Open the map of Lagos skate spots">
      <svg className="sl-map-svg" viewBox="-120 -64 840 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="sl-heat-grad">
            <stop offset="0%" stopColor="#ff5a1f" stopOpacity="0.5" />
            <stop offset="45%" stopColor="#ff5a1f" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#ff5a1f" stopOpacity="0" />
          </radialGradient>
          <pattern id="sl-map-dots" width="14" height="14" patternUnits="userSpaceOnUse">
            <circle className="sl-map-dot" cx="1" cy="1" r="0.9" />
          </pattern>
          <pattern id="sl-water" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect className="sl-map-water" width="8" height="8" />
            <line className="sl-map-hatch" x1="0" y1="0" x2="0" y2="8" />
          </pattern>
        </defs>

        {/* land texture */}
        <rect x="-120" y="-64" width="840" height="760" fill="url(#sl-map-dots)" />

        {/* Lagos Lagoon and the Atlantic */}
        <path
          className="sl-map-shore"
          d="M300 150 C 360 140, 430 170, 500 160 S 720 170, 720 170 L 720 440 C 600 432, 540 452, 470 450 C 420 445, 400 420, 350 425 C 310 430, 290 410, 280 380 C 270 345, 290 320, 285 285 C 280 245, 260 215, 270 190 C 278 170, 285 155, 300 150 Z"
          fill="url(#sl-water)"
        />
        <path
          className="sl-map-shore"
          d="M-120 518 L0 520 C 120 505, 220 530, 330 512 S 520 520, 720 512 L 720 696 L -120 696 Z"
          fill="url(#sl-water)"
        />
        <text className="sl-map-label sl-map-label--water" x="470" y="300" textAnchor="middle">
          Lagos Lagoon
        </text>

        {/* main roads */}
        <g className="sl-map-road">
          <path d="M60 20 C 110 110, 170 160, 200 240 S 215 320, 220 345" />
          <path d="M215 300 C 245 330, 255 380, 260 470" strokeDasharray="5 6" />
          <path d="M20 160 C 80 210, 120 280, 150 370" />
          <path d="M262 474 C 330 470, 420 485, 600 470" />
          <path d="M0 330 C 80 345, 130 360, 153 371 S 200 400, 229 411" />
        </g>
        <g className="sl-map-road sl-map-road--minor">
          <path d="M0 90 C 120 80, 200 110, 300 95" />
          <path d="M40 260 C 120 250, 170 270, 270 255" />
          <path d="M90 0 L 120 540" />
          <path d="M0 440 C 80 430, 160 445, 240 432" />
        </g>

        {/* soft glow where spots are */}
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
          Lagos spots
        </span>
        <span className="sl-chip">Preview</span>
      </div>

      <div className="sl-card">
        <span className="sl-card-pin" aria-hidden="true">
          <MapPin className="h-5 w-5" />
        </span>
        <div key={`b-${active}`} className="sl-card-body sl-card-swap">
          <p className="sl-card-title">{current.spot}</p>
          <p className="sl-card-meta">
            {current.area} · {current.obstacles}
          </p>
        </div>
        <span className="sl-card-go" aria-hidden="true">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}
