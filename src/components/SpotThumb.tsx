import ObstacleGlyph from '@/components/line/ObstacleGlyph';
import { cropStyle } from '@/lib/media-crop';
import type { Spot } from '@/types';
import { cn } from '@/lib/utils';

/** A spot's photo, or a drawing of its main obstacle when it has none yet. */
export default function SpotThumb({
  spot,
  className,
}: {
  spot: Pick<Spot, 'media' | 'obstacles'>;
  className?: string;
}) {
  const photo = spot.media.find((m) => m.kind === 'image');
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-secondary',
        className
      )}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo.url}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          style={cropStyle(photo)}
        />
      ) : (
        <ObstacleGlyph obstacle={spot.obstacles[0] ?? 'Flatground'} className="h-[55%] w-[70%]" />
      )}
    </span>
  );
}
