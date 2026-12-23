import { segmentFor } from '@/lib/line';
import { cn } from '@/lib/utils';

/** One obstacle from the line, small enough to sit beside a word. */
export default function ObstacleGlyph({
  obstacle,
  className,
}: {
  obstacle: string;
  className?: string;
}) {
  const segment = segmentFor(obstacle);
  return (
    <svg
      viewBox={`0 -44 ${segment.width} 74`}
      className={cn('sesh-glyph h-4 w-[22px] shrink-0', className)}
      aria-hidden="true"
    >
      <path d={`M0 0 ${segment.shape}`} />
      {segment.detail && <path d={segment.detail} />}
    </svg>
  );
}
