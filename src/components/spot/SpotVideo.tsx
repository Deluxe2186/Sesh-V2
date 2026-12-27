'use client';

import { PlayCircle } from 'lucide-react';
import { useState } from 'react';

/**
 * A spot video that says so when this browser can't play it. Phones often
 * record H.265 (HEVC), which many browsers can't decode: the <video> then
 * errors, or loads with sound but no picture (videoWidth 0), and used to
 * show as an empty box. Here it shows a link to open the file instead.
 */
export default function SpotVideo({
  src,
  className,
  thumbnail = false,
}: {
  src: string;
  className?: string;
  /** Small, silent preview (gallery strip): no controls, no message text. */
  thumbnail?: boolean;
}) {
  const [unplayable, setUnplayable] = useState(false);

  if (unplayable) {
    if (thumbnail) {
      return (
        <span className="flex h-full w-full items-center justify-center bg-secondary text-muted">
          <PlayCircle className="h-6 w-6" aria-hidden="true" />
        </span>
      );
    }
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-secondary p-4 text-center">
        <PlayCircle className="h-8 w-8 text-muted" aria-hidden="true" />
        <p className="text-sm text-muted">This video can&apos;t play in this browser.</p>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium text-accent underline underline-offset-2"
        >
          Open video
        </a>
      </div>
    );
  }

  return (
    <video
      src={src}
      className={className}
      controls={!thumbnail}
      muted={thumbnail}
      playsInline
      preload="metadata"
      onError={() => setUnplayable(true)}
      onLoadedMetadata={(e) => {
        if (e.currentTarget.videoWidth === 0) setUnplayable(true);
      }}
    />
  );
}
