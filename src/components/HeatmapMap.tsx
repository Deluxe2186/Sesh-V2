'use client';

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { Maximize } from 'lucide-react';
import { useCallback, useEffect, useRef, useMemo, useState } from 'react';
import MapLocationControl from '@/components/MapLocationControl';
import type { Spot, BusyByTime } from '@/types';
import { cn } from '@/lib/utils';
import { NIGERIA_LEAFLET_BOUNDS, NIGERIA_MIN_ZOOM } from '@/lib/location';
import { useSettings } from '@/lib/settings';
import { SPOT_POPUP_CLASS, bindHoverPopup, spotPopupHtml } from '@/lib/spotPopup';
import {
  PULSE_DURATION,
  expectedVisits,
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
  const { settings } = useSettings();
  const lowDataMode = settings.lowDataMode;

  // Each spot against the busiest one for the chosen time, like the list beside
  // the map. (Comparing with weekly totals made every marker read "Quiet".)
  const spotVisits = useMemo(() => {
    const visits = spots.map((spot) => expectedVisits(spot, timeOfDay, isWeekend));
    const max = Math.max(...visits, 1);
    return spots.map((spot, i) => ({ spot, ratio: visits[i] / max }));
  }, [spots, timeOfDay, isWeekend]);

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

  // Initialize map
  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;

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

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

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
      // Stop running animations first. A zoom animation that finishes after
      // remove() would otherwise crash with "_leaflet_pos of undefined".
      map.stop();
      (map as L.Map & { _animatingZoom?: boolean })._animatingZoom = false;
      map.remove();
      mapRef.current = null;
      markersRef.current = {};
    };
  }, []);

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

      /* Expanding rings: flat tints that stack up towards the middle */
      .pulse-ring {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 100%;
        height: 100%;
        box-sizing: border-box;
        border-radius: 50%;
        background: var(--color);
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
        border: 2.5px solid var(--surface);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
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
        border: 3px solid var(--foreground);
        border-radius: 50%;
        transform: translate(-50%, -50%);
        animation: heatmap-selected 1.5s ease-in-out infinite;
      }

      @keyframes heatmap-ring-expand {
        0% {
          transform: translate(-50%, -50%) scale(0.18);
          opacity: 0;
        }
        12% {
          opacity: 0.45;
        }
        70% {
          opacity: 0.22;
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
        opacity: 0.2;
      }
      .heatmap-low-data .pulse-core,
      .heatmap-low-data .pulse-selected-ring {
        animation: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .pulse-ring {
          animation: none;
          transform: translate(-50%, -50%) scale(var(--static-scale));
          opacity: 0.2;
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
        !fullBleed && 'rounded-[20px] border',
        lowDataMode && 'heatmap-low-data'
      )}
    >
      <div ref={containerRef} className="h-full w-full" />
      <MapLocationControl map={mapRef.current} />
      {showCompass && mapReady && spots.length > 0 && (
        <button
          type="button"
          onClick={resetToAllSpots}
          className="map-compass absolute right-4 top-4 z-[1000] inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border bg-surface text-foreground shadow-md transition-colors hover:bg-secondary"
          aria-label="Reset view to show all spots"
          title="Show all spots"
        >
          <Maximize className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}