'use client';

import ObstacleGlyph from '@/components/line/ObstacleGlyph';
import { cn } from '@/lib/utils';
import type { Obstacle } from '@/types';

export const ALL_OBSTACLES: Obstacle[] = [
  'Stairs',
  'Ramp',
  'Rail',
  'Ledge',
  'Gap',
  'Flatground',
  'Bank',
  'Manual pad',
  'Bowl',
];

/** Drawn tiles for choosing obstacles. */
export default function ObstaclePicker({
  value,
  onToggle,
  options = ALL_OBSTACLES,
  labelledBy,
  className,
}: {
  value: readonly string[];
  onToggle: (obstacle: Obstacle) => void;
  options?: readonly Obstacle[];
  labelledBy?: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className={cn('grid grid-cols-3 gap-2', className)}
    >
      {options.map((obstacle) => {
        const on = value.includes(obstacle);
        return (
          <button
            key={obstacle}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(obstacle)}
            className={cn(
              'flex flex-col items-center justify-end gap-2 rounded-[18px] px-2 pb-3 pt-4 text-sm font-semibold transition-colors',
              on
                ? 'bg-foreground text-background'
                : 'bg-secondary text-foreground hover:bg-foreground/15'
            )}
          >
            {/* Same drawing scale for every tile, so a stair set looks bigger than a kerb. */}
            <span className="flex h-9 items-end">
              <ObstacleGlyph
                obstacle={obstacle}
                className="h-9 w-auto max-w-[76px]"
              />
            </span>
            {obstacle}
          </button>
        );
      })}
    </div>
  );
}
