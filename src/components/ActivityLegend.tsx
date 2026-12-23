import { ACTIVITY_LEVELS } from '@/lib/heatmapStyle';
import { cn } from '@/lib/utils';

// One ring per level. The ring grows with the level, like the markers on the map.
const RING_RADIUS = [7, 10, 13, 16];

function RingIcon({ color, radius }: { color: string; radius: number }) {
  return (
    <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" aria-hidden="true">
      <circle cx={18} cy={18} r={radius} fill={color} fillOpacity={0.12} stroke={color} strokeWidth={2} />
      <circle cx={18} cy={18} r={3} fill={color} stroke="white" strokeWidth={1.5} />
    </svg>
  );
}

export default function ActivityLegend({ className, flat = false }: { className?: string; flat?: boolean }) {
  return (
    <section
      aria-label="Activity level legend"
      className={cn(!flat && 'rounded-[20px] border bg-surface/90 px-3.5 py-3 shadow-xl backdrop-blur-md', className)}
    >
      <h2 className="text-sm font-semibold">Activity level</h2>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 lg:grid-cols-1">
        {ACTIVITY_LEVELS.map((level, index) => (
          <li key={level.key} className="flex items-center gap-2">
            <RingIcon color={level.color} radius={RING_RADIUS[index]} />
            <span className="text-sm">{level.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
