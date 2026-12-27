import type { CSSProperties } from 'react';

/** Decorative halftone dot blob (see .sl-halftone in landing.css). */
export default function Halftone({
  size,
  accent = false,
  style,
}: {
  size?: number;
  accent?: boolean;
  style?: CSSProperties;
}) {
  return (
    <span
      className={`sl-halftone${accent ? ' sl-halftone--accent' : ''}`}
      style={{ ...(size ? ({ '--size': `${size}px` } as CSSProperties) : null), ...style }}
      aria-hidden="true"
    />
  );
}
