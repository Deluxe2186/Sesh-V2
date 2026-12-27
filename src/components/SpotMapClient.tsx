'use client';

import dynamic from 'next/dynamic';
import { MapLoading } from '@/components/MapStatus';
import { retryImport } from '@/lib/retryImport';
import type { Spot } from '@/types';

const SpotMap = dynamic(() => retryImport(() => import('@/components/SpotMap')), {
  ssr: false,
  loading: () => <MapLoading />,
});

export default function SpotMapClient(props: {
  spots: Spot[];
  selectedId?: string | null;
  focusRequest?: { id: string; request: number } | null;
  hoveredId?: string | null;
  onSelect?: (id: string) => void;
  onHover?: (id: string | null) => void;
  onView?: (id: string) => void;
  height?: string;
  showHoverCard?: boolean;
  fullBleed?: boolean;
  getFocusOffset?: () => [number, number];
}) {
  return <SpotMap {...props} />;
}
