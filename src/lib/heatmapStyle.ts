// Shared look of the heatmap markers and the legend.
// Busier spot -> bigger rings, more rings, and a stronger orange. It is one
// colour getting deeper, so the order reads without checking the legend.
// The values are set per theme in globals.css (--heat-1 to --heat-4).

import type { BusyByTime, Spot } from '@/types';

export const PULSE_DURATION = 4; // seconds for one ring to expand and fade

export interface ActivityLevel {
  key: 'quiet' | 'moderate' | 'busy' | 'peak';
  label: string;
  /** ratio range (0 to 1) of visits compared with the busiest spot */
  min: number;
  max: number;
  color: string;
  rings: number;
}

export const ACTIVITY_LEVELS: ActivityLevel[] = [
  { key: 'quiet', label: 'Quiet', min: 0, max: 0.25, color: 'var(--heat-1)', rings: 1 },
  { key: 'moderate', label: 'Moderate', min: 0.25, max: 0.5, color: 'var(--heat-2)', rings: 2 },
  { key: 'busy', label: 'Busy', min: 0.5, max: 0.75, color: 'var(--heat-3)', rings: 3 },
  { key: 'peak', label: 'Peak', min: 0.75, max: 1.01, color: 'var(--heat-4)', rings: 4 },
];

export function getActivityLevel(ratio: number): ActivityLevel {
  return ACTIVITY_LEVELS.find((level) => ratio < level.max) ?? ACTIVITY_LEVELS[ACTIVITY_LEVELS.length - 1];
}

/** Outer ring diameter in px: grows smoothly with visits (48 to 128). */
export function getMarkerDiameter(ratio: number): number {
  return 48 + Math.min(Math.max(ratio, 0), 1) * 80;
}

/** Centre dot diameter in px (14 to 26). */
export function getCoreDiameter(ratio: number): number {
  return 14 + Math.min(Math.max(ratio, 0), 1) * 12;
}

/** Stable 0 to PULSE_DURATION offset so spots do not all pulse together. */
export function getPulseOffset(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash << 5) - hash + id.charCodeAt(i);
    hash |= 0;
  }
  return (Math.abs(hash) % 1000) / 1000 * PULSE_DURATION;
}

/** Visits to expect at a spot for a time of day, on a weekday or a weekend. */
export function expectedVisits(
  spot: Pick<Spot, 'busyByTime' | 'busyByDay'>,
  timeOfDay: keyof BusyByTime,
  isWeekend: boolean
): number {
  const days = isWeekend ? spot.busyByDay.slice(5, 7) : spot.busyByDay.slice(0, 5);
  const perDay = days.reduce((a, b) => a + b, 0) / Math.max(days.length, 1);
  const weight = isWeekend ? 0.7 : 0.3;
  return spot.busyByTime[timeOfDay] * weight + perDay * (1 - weight);
}
