'use client';

import { useEffect, useState } from 'react';
import { buildLine } from '@/lib/line';
import { cn } from '@/lib/utils';

const TOP = -52;
const BOTTOM = 34;
/** Ground drawn past both ends so the line runs edge to edge at any width. */
const RUNOFF = 3000;
/** Short lines sit in the middle of at least this much ground, so one obstacle
    doesn't blow up to fill the page. */
const MIN_WIDTH = 440;
/** Drawing units the board covers each second. */
const SPEED = 62;

/**
 * Draws a spot from its obstacles (see lib/line). `rolling` sends a board
 * along it; pass it only when someone is really skating there, so the
 * movement means something.
 */
export default function SpotLine({
  obstacles,
  rolling = false,
  labels = false,
  draw = false,
  className,
}: {
  obstacles: string[];
  rolling?: boolean;
  /** Name each obstacle under its drawing. */
  labels?: boolean;
  /** Draw the line in from the left when it first appears. */
  draw?: boolean;
  className?: string;
}) {
  const line = buildLine(obstacles);
  // SVG motion ignores the reduced motion setting, so check it here.
  const [canMove, setCanMove] = useState(false);
  useEffect(() => {
    setCanMove(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  const width = Math.max(line.width, MIN_WIDTH);
  const inset = (width - line.width) / 2;
  const lead = inset + 60;
  const ridePath = `M${-lead} 0 h${lead} ${line.ride} h${lead}`;
  const seconds = ((line.width + lead * 2) / SPEED).toFixed(1);
  const ground = `M${-RUNOFF} 0 H0 ${line.shape} H${line.width + RUNOFF}`;

  return (
    <div className={cn('sesh-line', className)}>
      <div className={cn('overflow-hidden', draw && 'sesh-line-draw')}>
        <svg
          viewBox={`${-inset} ${TOP} ${width} ${BOTTOM - TOP}`}
          className="block h-full max-h-[inherit] w-full overflow-visible"
          role="img"
          aria-label={`Drawing of ${(obstacles.length ? obstacles : ['Flatground']).join(', ')}`}
        >
          <path d={`${ground} V400 H${-RUNOFF} Z`} className="sesh-line-ground" />
          <path
            d={ground}
            className="sesh-line-stroke"
          />
          {line.detail && <path d={line.detail} className="sesh-line-stroke sesh-line-detail" />}
          {rolling && canMove && (
            <g className="sesh-line-board">
              <path d="M-11 -7.5 q2 2.5 5 2.5 h12 q3 0 5 -2.5" />
              <circle cx="-5.5" cy="-2.2" r="2.2" />
              <circle cx="5.5" cy="-2.2" r="2.2" />
              <animateMotion dur={`${seconds}s`} repeatCount="indefinite" rotate="auto" path={ridePath} />
            </g>
          )}
        </svg>
      </div>
      {labels && (
        <ul className="relative mt-2 h-5" aria-hidden="true">
          {line.stops.map((stop, i) => (
            <li
              key={`${stop.obstacle}-${i}`}
              className="absolute -translate-x-1/2 whitespace-nowrap text-xs font-medium text-muted sm:text-sm"
              style={{ left: `${((inset + stop.centre * line.width) / width) * 100}%` }}
            >
              {stop.obstacle}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
