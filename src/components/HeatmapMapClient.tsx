'use client';

import dynamic from 'next/dynamic';
import { MapLoading } from '@/components/MapStatus';
import { retryImport } from '@/lib/retryImport';
import type { Spot } from '@/types';

const HeatmapMap = dynamic(() => retryImport(() => import('@/components/HeatmapMap')), {
  ssr: false,
  loading: () => <MapLoading label="Loading heatmap…" />,
});

export default function HeatmapMapClient(props: {
  spots: Spot[];
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
  isWeekend: boolean;
  selectedSpotId: string | null;
  focusRequest?: { id: string; request: number } | null;
  onSpotClick: (id: string) => void;
  onView?: (id: string) => void;
  height?: string;
  fullBleed?: boolean;
  getFocusOffset?: () => [number, number];
}) {
  return <HeatmapMap {...props} />;
}