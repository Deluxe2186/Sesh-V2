import type { CSSProperties } from 'react';

/** Sets the --d custom property the landing entrance animations read. */
export function delay(seconds: number): CSSProperties {
  return { '--d': `${seconds}s` } as CSSProperties;
}
