import { ACTIVITY_LEVELS } from '@/lib/heatmapStyle';
import { cn } from '@/lib/utils';

// Static picture of a marker: more rings and a wider spread for busier levels.
const MAX_RADIUS = [9, 12.5, 16, 20];

function RingIcon({ rings, color, maxRadius }: { rings: number; color: string; maxRadius: number }) {
  const centre = 22;
  return (
    <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0" aria-hidden="true">
      {Array.from({ length: rings }, (_, i) => {
        const radius = 4 + ((i + 1) / rings) * (maxRadius - 4);
        return (
          <circle
            key={i}
            cx={centre}
            cy={centre}
            r={radius}
            fill={color}
            fillOpacity={0.1}
            stroke={color}
            strokeWidth={2}
          />
        );
      })}
      <circle cx={centre} cy={centre} r={3.5} fill={color} stroke="white" strokeWidth={1.5} />
    </svg>
  );
}

export default function ActivityLegend({ className, flat = false }: { className?: string; flat?: boolean }) {
  return (
    <section
      aria-label="Activity level legend"
      className={cn(!flat && 'rounded-[24px] border bg-surface/90 p-4 shadow-xl backdrop-blur-md', className)}
    >
      <h2 className="text-sm font-semibold">Activity level</h2>
      <p className="mt-0.5 text-xs text-muted">More skaters means bigger rings and more of them.</p>
      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 lg:grid-cols-1">
        {ACTIVITY_LEVELS.map((level, index) => (
          <li key={level.key} className="flex items-center gap-2">
            <RingIcon rings={level.rings} color={level.color} maxRadius={MAX_RADIUS[index]} />
            <div className="min-w-0 leading-tight">
              <p className="text-sm font-medium">{level.label}</p>
              <p className="text-xs text-muted">
                {level.rings} {level.rings === 1 ? 'ring' : 'rings'}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
