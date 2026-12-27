import type { CSSProperties } from 'react';

export interface MediaCrop {
  focusX: number;
  focusY: number;
  zoom: number;
}

export const DEFAULT_CROP: MediaCrop = { focusX: 50, focusY: 50, zoom: 1 };

/** Style for an object-cover image so the chosen focal point stays in frame. */
export function cropStyle(crop?: Partial<MediaCrop> | null): CSSProperties {
  const x = crop?.focusX ?? 50;
  const y = crop?.focusY ?? 50;
  const zoom = crop?.zoom ?? 1;
  return {
    objectPosition: `${x}% ${y}%`,
    transformOrigin: `${x}% ${y}%`,
    transform: zoom > 1 ? `scale(${zoom})` : undefined,
  };
}
