'use client';

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useCallback, useEffect, useRef, useMemo, useState } from 'react';
import MapLocationControl from '@/components/MapLocationControl';
import { addBaseTiles, whenSized } from '@/lib/mapBase';
import { MapTilesNotice } from '@/components/MapStatus';
import type { Spot, BusyByTime } from '@/types';
import { cn } from '@/lib/utils';
import { NIGERIA_LEAFLET_BOUNDS, NIGERIA_MIN_ZOOM } from '@/lib/location';
import { useSettings } from '@/lib/settings';
import { SPOT_POPUP_CLASS, bindHoverPopup, spotPopupHtml } from '@/lib/spotPopup';
import {
  PULSE_DURATION,
  getActivityLevel,
  getCoreDiameter,
  getMarkerDiameter,
  getPulseOffset,
} from '@/lib/heatmapStyle';

const LAGOS_CENTER: [number, number] = [6.5244, 3.3792];

interface HeatmapMapProps {
  spots: Spot[];
  timeOfDay: keyof BusyByTime;
  isWeekend: boolean;
  selectedSpotId: string | null;
  focusRequest?: { id: string; request: number } | null;
  onSpotClick: (id: string) => void;
  onView?: (id: string) => void;
  height?: string;
  showCompass?: boolean;
  fullBleed?: boolean;
  /** Pixels to move a focused spot away from the centre: [right, down]. */
  getFocusOffset?: () => [number, number];
}

const DEFAULT_ZOOM = 11;

export default function HeatmapMap({
  spots,
  timeOfDay,
  isWeekend,
  selectedSpotId,
  focusRequest = null,
  onSpotClick,
  onView,
  height = '100%',
  showCompass = true,
  fullBleed = false,
  getFocusOffset,
}: HeatmapMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const onSpotClickRef = useRef(onSpotClick);
  const onViewRef = useRef(onView);
  const [mapReady, setMapReady] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);
  const retryTilesRef = useRef<() => void>(() => {});
  const { settings } = useSettings();
  const lowDataMode = settings.lowDataMode;

  // Calculate max visits for normalization
  const maxWeeklyVisits = useMemo(() =>
    Math.max(...spots.map(s => s.weeklyVisits), 1), [spots]);

  // Compute effective visits for each spot based on current filters
  const spotVisits = useMemo(() => {
    const weight = isWeekend ? 0.7 : 0.3;
    return spots.map(spot => {
      const timeVisits = spot.busyByTime[timeOfDay];
      const dayVisits = isWeekend
        ? (spot.busyByDay[5] + spot.busyByDay[6]) / 2
        : spot.busyByDay.slice(0, 5).reduce((a, b) => a + b, 0) / 5;
      const effectiveVisits = timeVisits * weight + dayVisits * (1 - weight);
      const finalVisits = Math.max(effectiveVisits, spot.weeklyVisits * 0.1);
      const ratio = Math.min(finalVisits / maxWeeklyVisits, 1);
      return { spot, finalVisits, ratio };
    });
  }, [spots, timeOfDay, isWeekend, maxWeeklyVisits]);

  useEffect(() => {
    onSpotClickRef.current = onSpotClick;
    onViewRef.current = onView;
  }, [onSpotClick, onView]);

  // "View spot" button inside the hover card
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function handleClick(e: MouseEvent) {
      const target = (e.target as HTMLElement)?.closest('[data-sesh-popup-link]') as HTMLElement | null;
      if (!target) return;
      e.preventDefault();
      const id = target.getAttribute('data-sesh-popup-link');
      if (id) onViewRef.current?.(id);
    }

    container.addEventListener('click', handleClick);
    return () => container.removeEventListener('click', handleClick);
  }, []);

  // Start the map once its container has a size (see whenSized).
  const [sized, setSized] = useState(false);
  useEffect(() => {
    if (!containerRef.current) return;
    return whenSized(containerRef.current, () => setSized(true));
  }, []);

  // Initialize map
  useEffect(() => {
    if (!sized || mapRef.current || !containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: LAGOS_CENTER,
      zoom: DEFAULT_ZOOM,
      // Keep the view inside Nigeria: dragging past the edge springs back.
      maxBounds: NIGERIA_LEAFLET_BOUNDS,
      maxBoundsViscosity: 1,
      minZoom: NIGERIA_MIN_ZOOM,
      scrollWheelZoom: true,
      touchZoom: true,
      zoomControl: true,
      preferCanvas: true,
    });

    const tiles = addBaseTiles(map, setTilesFailed);
    retryTilesRef.current = tiles.retry;

    mapRef.current = map;
    setMapReady(true);

    // Keep Leaflet in sync when the full-screen container changes size.
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (mapRef.current === map) map.invalidateSize();
          })
        : null;
    resizeObserver?.observe(containerRef.current);

    return () => {
      resizeObserver?.disconnect();
      tiles.stop();
      // Stop running animations first. A zoom animation that finishes after
      // remove() would otherwise crash with "_leaflet_pos of undefined".
      map.stop();
      (map as L.Map & { _animatingZoom?: boolean })._animatingZoom = false;
      map.remove();
      mapRef.current = null;
      markersRef.current = {};
    };
  }, [sized]);

  // Reset map to show all spots
  const resetToAllSpots = () => {
    const map = mapRef.current;
    if (!map || spots.length === 0) return;

    const bounds = L.latLngBounds(
      spots.map((spot) => [spot.lat, spot.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: DEFAULT_ZOOM });
  };

  // Create pulsing circle marker using DivIcon with CSS animations
  const createPulseMarker = useCallback((
    lat: number,
    lng: number,
    ratio: number,
    spotId: string,
    isSelected: boolean,
    isHovered: boolean,
    spot: Spot
  ) => {
    const level = getActivityLevel(ratio);
    const color = level.color;
    const ringCount = level.rings;

    // Selected or hovered spots grow a little
    const emphasis = isSelected || isHovered ? 1.15 : 1;
    const diameter = Math.round(getMarkerDiameter(ratio) * emphasis);
    const coreSize = Math.round(getCoreDiameter(ratio) * emphasis);
    const offset = getPulseOffset(spotId);

    // Rings expand one after another. Negative delays start them mid-cycle,
    // so every ring is already visible on the first frame.
    let ringsHtml = '';
    for (let i = 0; i < ringCount; i++) {
      const delay = -(offset + (i / ringCount) * PULSE_DURATION);
      ringsHtml += `<div class="pulse-ring" style="--ring-delay:${delay.toFixed(2)}s;--static-scale:${((i + 1) / ringCount).toFixed(2)}"></div>`;
    }

    const iconHtml = `
      <div class="heatmap-pulse-marker" style="
        --color: ${color};
        --pulse-duration: ${PULSE_DURATION}s;
        width: ${diameter}px;
        height: ${diameter}px;
      ">
        ${ringsHtml}
        ${isSelected ? '<div class="pulse-selected-ring"></div>' : ''}
        <div class="pulse-core" style="width:${coreSize}px;height:${coreSize}px"></div>
        <div class="pulse-hit"></div>
      </div>
    `;

    const icon = L.divIcon({
      html: iconHtml,
      className: 'heatmap-custom-marker',
      iconSize: [diameter, diameter],
      iconAnchor: [diameter / 2, diameter / 2],
    });

    // Busier spots sit on top of quieter ones
    const marker = L.marker([lat, lng], {
      icon,
      interactive: true,
      zIndexOffset: Math.round(ratio * 1000) + (isSelected ? 2000 : 0),
    }).addTo(mapRef.current!);

    marker.on('click', () => onSpotClickRef.current(spotId));

    // Hover card, same as the Explore map
    const popup = L.popup({
      className: SPOT_POPUP_CLASS,
      closeButton: false,
      offset: [0, -(coreSize / 2 + 8)],
    }).setContent(spotPopupHtml(spot));
    bindHoverPopup(mapRef.current!, marker, popup);

    return marker;
  }, []);

  // Update markers when data changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // Remove markers for spots no longer in the list
    Object.keys(markersRef.current).forEach((id) => {
      if (!spots.some((s) => s.id === id)) {
        markersRef.current[id].remove();
        delete markersRef.current[id];
      }
    });

    // Add or update markers
    spotVisits.forEach(({ spot, ratio }) => {
      const isSelected = spot.id === selectedSpotId;

      if (!markersRef.current[spot.id]) {
        const marker = createPulseMarker(
          spot.lat,
          spot.lng,
          ratio,
          spot.id,
          isSelected,
          false,
          spot
        );
        markersRef.current[spot.id] = marker;
      } else {
        // Update existing marker by recreating it (simpler for DivIcon)
        markersRef.current[spot.id].remove();
        const marker = createPulseMarker(
          spot.lat,
          spot.lng,
          ratio,
          spot.id,
          isSelected,
          false,
          spot
        );
        markersRef.current[spot.id] = marker;
      }
    });
  }, [spotVisits, selectedSpotId, mapReady, createPulseMarker]);

  // Focus spot selections
  useEffect(() => {
    const map = mapRef.current;
    const selectedId = focusRequest?.id ?? selectedSpotId;
    if (!map || !selectedId) return;

    const spot = spots.find((candidate) => candidate.id === selectedId);
    if (spot) {
      const [dx, dy] = getFocusOffset?.() ?? [0, 0];
      const center = map.unproject(map.project([spot.lat, spot.lng], 16).subtract([dx, dy]), 16);
      map.flyTo(center, 16, { animate: true, duration: 0.8 });
    }
  }, [focusRequest, selectedSpotId, spots, mapReady]);

  // Inject CSS animations once
  useEffect(() => {
    if (document.getElementById('heatmap-pulse-styles')) return;

    const style = document.createElement('style');
    style.id = 'heatmap-pulse-styles';
    style.textContent = `
      .heatmap-custom-marker {
        pointer-events: none;
      }

      .heatmap-pulse-marker {
        position: relative;
        pointer-events: none;
      }

      /* Expanding rings: strong border, soft tint, white halo and glow so they
         stay visible on light and dark map tiles */
      .pulse-ring {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 100%;
        height: 100%;
        box-sizing: border-box;
        border: 3px solid var(--color);
        border-radius: 50%;
        background: color-mix(in srgb, var(--color) 14%, transparent);
        box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.85), 0 0 14px var(--color);
        transform: translate(-50%, -50%) scale(0.18);
        opacity: 0;
        animation: heatmap-ring-expand var(--pulse-duration) ease-out infinite;
        animation-delay: var(--ring-delay);
        will-change: transform, opacity;
      }

      /* Centre dot */
      .pulse-core {
        position: absolute;
        top: 50%;
        left: 50%;
        box-sizing: border-box;
        border-radius: 50%;
        background: var(--color);
        border: 2.5px solid #ffffff;
        box-shadow: 0 0 12px 3px var(--color), 0 1px 4px rgba(0, 0, 0, 0.4);
        transform: translate(-50%, -50%);
        animation: heatmap-core-breathe 3s ease-in-out infinite;
      }

      /* Bigger invisible tap area so small dots are easy to press */
      .pulse-hit {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        transform: translate(-50%, -50%);
        pointer-events: auto;
        cursor: pointer;
      }

      .pulse-selected-ring {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 36px;
        height: 36px;
        box-sizing: border-box;
        border: 2px solid #ffffff;
        border-radius: 50%;
        box-shadow: 0 0 0 2px var(--color), 0 0 16px var(--color);
        transform: translate(-50%, -50%);
        animation: heatmap-selected 1.5s ease-in-out infinite;
      }

      @keyframes heatmap-ring-expand {
        0% {
          transform: translate(-50%, -50%) scale(0.18);
          opacity: 0;
        }
        12% {
          opacity: 1;
        }
        70% {
          opacity: 0.85;
        }
        100% {
          transform: translate(-50%, -50%) scale(1);
          opacity: 0;
        }
      }

      @keyframes heatmap-core-breathe {
        0%, 100% { transform: translate(-50%, -50%) scale(1); }
        50% { transform: translate(-50%, -50%) scale(1.12); }
      }

      @keyframes heatmap-selected {
        0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
        50% { transform: translate(-50%, -50%) scale(1.25); opacity: 0.6; }
      }

      /* Low data mode and reduced motion: no animation, rings stay fixed and visible */
      .heatmap-low-data .pulse-ring {
        animation: none;
        transform: translate(-50%, -50%) scale(var(--static-scale));
        opacity: 0.85;
      }
      .heatmap-low-data .pulse-core,
      .heatmap-low-data .pulse-selected-ring {
        animation: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .pulse-ring {
          animation: none;
          transform: translate(-50%, -50%) scale(var(--static-scale));
          opacity: 0.85;
        }
        .pulse-core,
        .pulse-selected-ring {
          animation: none;
        }
      }
    `;
    document.head.appendChild(style);

    return () => {
      // Keep styles for other map instances
    };
  }, []);

  return (
    <div
      style={{ height, width: '100%' }}
      className={cn(
        'relative z-0 isolate overflow-hidden',
        !fullBleed && 'rounded-[12px] border',
        lowDataMode && 'heatmap-low-data'
      )}
    >
      <div ref={containerRef} className="h-full w-full" />
      {tilesFailed && <MapTilesNotice onRetry={() => retryTilesRef.current()} />}
      <MapLocationControl map={mapRef.current} />
      {showCompass && mapReady && spots.length > 0 && (
        <button
          type="button"
          onClick={resetToAllSpots}
          className="map-compass absolute top-4 right-4 lg:top-6 lg:right-6 z-[1000] inline-flex items-center justify-center rounded-full bg-surface px-3 py-2 text-sm font-medium text-foreground shadow-lg border border-border transition-all hover:bg-surface-elevated focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 dark:bg-surface-dark dark:hover:bg-surface-elevated-dark"
          aria-label="Reset view to show all spots"
          title="Show all spots"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2" />
          </svg>
        </button>
      )}
    </div>
  );
}