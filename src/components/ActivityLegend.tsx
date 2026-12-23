import { ACTIVITY_LEVELS } from '@/lib/heatmapStyle';

/** The heatmap's one-colour scale, from quiet to peak. */
export default function ActivityLegend() {
  return (
    <ul aria-label="Activity level legend" className="flex gap-0.5">
      {ACTIVITY_LEVELS.map((level) => (
        <li key={level.key} className="flex-1">
          <span
            className="block h-2 rounded-[2px]"
            style={{ background: level.color }}
            aria-hidden="true"
          />
          <span className="mt-1.5 block text-xs text-muted">{level.label}</span>
        </li>
      ))}
    </ul>
  );
}
