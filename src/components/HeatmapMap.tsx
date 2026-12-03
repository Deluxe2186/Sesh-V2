'use client';

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useCallback, useEffect, useRef, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import MapLocationControl from '@/components/MapLocationControl';
import type { Spot, BusyByTime } from '@/types';
import { cn } from '@/lib/utils';
import { useSettings } from '@/lib/settings';

const LAGOS_CENTER: [number, number] = [6.5244, 3.3792];

interface HeatmapMapProps {
  spots: Spot[];
  timeOfDay: keyof BusyByTime;
  isWeekend: boolean;
  selectedSpotId: string | null;
  focusRequest?: { id: string; request: number } | null;
  onSpotClick: (id: string) => void;
  height?: string;
  showCompass?: boolean;
  fullBleed?: boolean;
  /** Pixels to move a focused spot away from the centre: [right, down]. */
  getFocusOffset?: () => [number, number];
}

const DEFAULT_ZOOM = 11;

// Density tiers for visual differentiation
// Visit ranges (weeklyVisits) mapped to ratio tiers:
//   Quiet (0-0.25):      0 - 8   weekly visits  → 1 ring, cyan-blue
//   Moderate (0.25-0.5):  9 - 25  weekly visits  → 1 ring, vivid purple
//   Busy (0.5-0.75):      26 - 50 weekly visits  → 2 rings, intense orange
//   Peak (0.75-1.0):      51+     weekly visits  → 2 rings, pure red
// Assumes max ~65 weekly visits across all spots (adjust if needed)
const DENSITY_TIERS = {
  low: { min: 0, max: 0.25, baseSize: 32, maxSize: 56, baseOpacity: 0.36, maxOpacity: 0.648 },
  medium: { min: 0.25, max: 0.5, baseSize: 56, maxSize: 84, baseOpacity: 0.504, maxOpacity: 0.864 },
  high: { min: 0.5, max: 0.75, baseSize: 84, maxSize: 116, baseOpacity: 0.648, maxOpacity: 1.0 },
  peak: { min: 0.75, max: 1, baseSize: 116, maxSize: 152, baseOpacity: 0.792, maxOpacity: 1.0 },
} as const;

// Color palette: cool blues (quiet) → warm oranges/reds (busy) - HIGH SATURATION
const getDensityColor = (ratio: number): string => {
  if (ratio < 0.25) return 'rgb(0, 160, 255)';       // Vibrant cyan-blue - quiet
  if (ratio < 0.5) return 'rgb(180, 0, 255)';        // Vivid purple - moderate
  if (ratio < 0.75) return 'rgb(255, 100, 0)';       // Intense orange - busy
  return 'rgb(255, 30, 30)';                          // Pure red - peak
};

const getDensityTier = (ratio: number) => {
  if (ratio < 0.25) return DENSITY_TIERS.low;
  if (ratio < 0.5) return DENSITY_TIERS.medium;
  if (ratio < 0.75) return DENSITY_TIERS.high;
  return DENSITY_TIERS.peak;
};

// Number of pulse rings based on activity tier (fewer rings = lower activity)
const getRingCount = (ratio: number): number => {
  if (ratio < 0.25) return 1;  // Quiet: 1 ring
  if (ratio < 0.5) return 1;   // Moderate: 1 ring
  if (ratio < 0.75) return 2;  // Busy: 2 rings
  return 2;                     // Peak: 2 rings
};

// Generate unique animation delay for each spot to stagger pulses
const getAnimationDelay = (id: string): string => {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i);
    hash |= 0;
  }
  return `${(Math.abs(hash) % 2000) / 1000}s`; // 0-2s delay
};

// Uniform pulse duration everywhere (4 seconds)
const PULSE_DURATION = 4;

export default function HeatmapMap({
  spots,
  timeOfDay,
  isWeekend,
  selectedSpotId,
  focusRequest = null,
  onSpotClick,
  height = '100%',
  showCompass = true,
  fullBleed = false,
  getFocusOffset,
}: HeatmapMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const onSpotClickRef = useRef(onSpotClick);
  const [mapReady, setMapReady] = useState(false);
  const [legendCollapsed, setLegendCollapsed] = useState(false);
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
  }, [onSpotClick]);

  // Initialize map
  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: LAGOS_CENTER,
      zoom: DEFAULT_ZOOM,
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
    isHovered: boolean
  ) => {
    const tier = getDensityTier(ratio);
    const color = getDensityColor(ratio);
    const ringCount = getRingCount(ratio);

    // Interpolate size and opacity within tier
    const tierProgress = (ratio - tier.min) / (tier.max - tier.min);
    const size = tier.baseSize + tierProgress * (tier.maxSize - tier.baseSize);
    const opacity = tier.baseOpacity + tierProgress * (tier.maxOpacity - tier.baseOpacity);

    const animationDelay = getAnimationDelay(spotId);
    // Uniform pulse duration everywhere: 4 seconds
    const pulseDuration = PULSE_DURATION;

    // Selected/hovered spots get emphasis
    const emphasisMultiplier = isSelected || isHovered ? 1.25 : 1;
    const emphasisOpacity = isSelected || isHovered ? Math.min(opacity * 1.5 * 1.2, 1.0) : opacity * 1.2;

    // Build rings based on activity tier
    const outerRingSize = size * emphasisMultiplier;
    const middleRingSize = outerRingSize * 0.65;
    const coreSize = outerRingSize * 0.35;

    // Max scale for pulse expansion - weaker activities fade out sooner (smaller max scale)
    // Quiet: 1.5, Moderate: 1.8, Busy: 2.0, Peak: 2.2
    const maxScale = ratio < 0.25 ? 1.5 : ratio < 0.5 ? 1.8 : ratio < 0.75 ? 2.0 : 2.2;

    // Tier-specific animation class
    const tierClass = ratio < 0.25 ? 'pulse-ring-quiet' :
                      ratio < 0.5 ? 'pulse-ring-moderate' :
                      ratio < 0.75 ? 'pulse-ring-busy' : 'pulse-ring-peak';

    let ringsHtml = '';
    // Always have outer ring
    ringsHtml += `
        <!-- Outer glow ring -->
        <div class="pulse-ring pulse-ring-outer ${tierClass}" style="
          width: ${outerRingSize}px;
          height: ${outerRingSize}px;
          border-color: ${color};
          animation-duration: ${pulseDuration}s;
          animation-delay: ${animationDelay};
        "></div>`;

    // Add middle ring for Busy and Peak tiers (ringCount >= 2)
    if (ringCount >= 2) {
      ringsHtml += `
        <!-- Middle pulse ring - delayed by 33% of cycle -->
        <div class="pulse-ring pulse-ring-middle ${tierClass}" style="
          width: ${middleRingSize}px;
          height: ${middleRingSize}px;
          border-color: ${color};
          animation-duration: ${pulseDuration}s;
          animation-delay: calc(${animationDelay} + ${pulseDuration}s * 0.33);
        "></div>`;
    }

    const iconHtml = `
      <div class="heatmap-pulse-marker" style="
        --size: ${outerRingSize}px;
        --color: ${color};
        --opacity: ${emphasisOpacity};
        --pulse-duration: ${pulseDuration}s;
        --animation-delay: ${animationDelay};
        --max-scale: ${maxScale};
        width: calc(var(--size) * 2);
        height: calc(var(--size) * 2);
      ">
        ${ringsHtml}
        <!-- Inner core -->
        <div class="pulse-core" style="
          width: ${coreSize}px;
          height: ${coreSize}px;
          background: ${color};
          opacity: ${emphasisOpacity};
        "></div>
        <!-- Selected indicator -->
        ${isSelected ? '<div class="pulse-selected-ring"></div>' : ''}
      </div>
    `;

    const icon = L.divIcon({
      html: iconHtml,
      className: 'heatmap-custom-marker',
      iconSize: [outerRingSize * 2, outerRingSize * 2],
      iconAnchor: [outerRingSize, outerRingSize],
    });

    const marker = L.marker([lat, lng], { icon, interactive: true }).addTo(mapRef.current!);

    marker.on('click', () => onSpotClickRef.current(spotId));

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
          false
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
          false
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
      /* Heatmap pulse marker container */
      .heatmap-pulse-marker {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      }

      .heatmap-custom-marker {
        pointer-events: auto;
      }

      /* Pulse rings - expanding and fading */
      .pulse-ring {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        border: 2px solid;
        border-radius: 50%;
        opacity: 0;
        animation-duration: var(--pulse-duration);
        animation-timing-function: ease-out;
        animation-iteration-count: infinite;
        will-change: transform, opacity;
      }

      /* Tier-specific animations (applied via JS) */
      .pulse-ring-quiet {
        animation-name: pulse-expand-quiet;
      }
      .pulse-ring-moderate {
        animation-name: pulse-expand-moderate;
      }
      .pulse-ring-busy {
        animation-name: pulse-expand-busy;
      }
      .pulse-ring-peak {
        animation-name: pulse-expand-peak;
      }

      .pulse-ring-outer {
        border-width: 3px;
        /* Delay: base duration * 0 (starts immediately) */
      }

      .pulse-ring-middle {
        border-width: 2px;
        /* Delay: base duration * 0.33 (starts 1/3 into cycle) */
        animation-delay: calc(var(--pulse-duration) * 0.33);
      }

      /* Core circle - steady with subtle breathing */
      .pulse-core {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        animation: pulse-breathe 3s ease-in-out infinite;
        will-change: transform, opacity;
        box-shadow:
          0 0 calc(var(--size) * 0.2) calc(var(--size) * 0.08) var(--color),
          0 0 calc(var(--size) * 0.4) calc(var(--size) * 0.15) var(--color),
          inset 0 0 calc(var(--size) * 0.1) calc(var(--size) * 0.02) rgba(255,255,255,0.3);
      }

      /* Selected state ring */
      .pulse-selected-ring {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: calc(var(--size) * 1.1);
        height: calc(var(--size) * 1.1);
        border: 2px solid var(--color);
        border-radius: 50%;
        opacity: 0.9;
        animation: pulse-selected 1.5s ease-in-out infinite;
        pointer-events: none;
      }

      /* Animations - tier-specific fade curves */
      @keyframes pulse-expand-quiet {
        0% {
          transform: translate(-50%, -50%) scale(0.3);
          opacity: 0.864;
        }
        20% {
          opacity: 0.288;
        }
        40% {
          opacity: 0.072;
        }
        60% {
          opacity: 0.0144;
        }
        100% {
          transform: translate(-50%, -50%) scale(1.5);
          opacity: 0;
        }
      }

      @keyframes pulse-expand-moderate {
        0% {
          transform: translate(-50%, -50%) scale(0.3);
          opacity: 0.936;
        }
        25% {
          opacity: 0.432;
        }
        50% {
          opacity: 0.1152;
        }
        75% {
          opacity: 0.0216;
        }
        100% {
          transform: translate(-50%, -50%) scale(1.8);
          opacity: 0;
        }
      }

      @keyframes pulse-expand-busy {
        0% {
          transform: translate(-50%, -50%) scale(0.3);
          opacity: 1.0;
        }
        25% {
          opacity: 0.504;
        }
        50% {
          opacity: 0.144;
        }
        75% {
          opacity: 0.0288;
        }
        100% {
          transform: translate(-50%, -50%) scale(2.0);
          opacity: 0;
        }
      }

      @keyframes pulse-expand-peak {
        0% {
          transform: translate(-50%, -50%) scale(0.3);
          opacity: 1.0;
        }
        30% {
          opacity: 0.576;
        }
        55% {
          opacity: 0.216;
        }
        80% {
          opacity: 0.0432;
        }
        100% {
          transform: translate(-50%, -50%) scale(2.2);
          opacity: 0;
        }
      }

      @keyframes pulse-breathe {
        0%, 100% {
          transform: translate(-50%, -50%) scale(1);
          opacity: var(--opacity);
        }
        50% {
          transform: translate(-50%, -50%) scale(1.08);
          opacity: calc(var(--opacity) * 0.7);
        }
      }

      @keyframes pulse-selected {
        0%, 100% {
          transform: translate(-50%, -50%) scale(1);
          opacity: 0.9;
          box-shadow: 0 0 0 0 var(--color);
        }
        50% {
          transform: translate(-50%, -50%) scale(1.05);
          opacity: 0.6;
          box-shadow: 0 0 0 8px transparent;
        }
      }

      /* Hover state - handled via JS recreation */
      .heatmap-custom-marker:hover .pulse-core {
        animation: pulse-breathe-hover 1.5s ease-in-out infinite;
      }

      @keyframes pulse-breathe-hover {
        0%, 100% {
          transform: translate(-50%, -50%) scale(1.15);
        }
        50% {
          transform: translate(-50%, -50%) scale(1.3);
        }
      }

      /* Low data mode - reduced motion */
      @media (prefers-reduced-motion: reduce) {
        .pulse-ring,
        .pulse-core,
        .pulse-selected-ring {
          animation: none !important;
        }
        .pulse-ring-outer {
          opacity: 0.25;
          transform: translate(-50%, -50%) scale(1.8);
        }
        .pulse-ring-middle {
          opacity: 0.2;
          transform: translate(-50%, -50%) scale(1.4);
        }
        .pulse-ring-inner {
          opacity: 0.15;
          transform: translate(-50%, -50%) scale(1.1);
        }
        .pulse-core {
          opacity: var(--opacity);
        }
      }

      .heatmap-low-data .pulse-ring {
        animation-duration: 4s !important;
      }
      .heatmap-low-data .pulse-core {
        animation-duration: 5s !important;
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

      {/* Legend - vertical, collapsible, with same pulse animation as map */}
      {mapReady && spots.length > 0 && (
        <div className="heatmap-legend absolute bottom-3 left-3 lg:bottom-4 lg:left-4 z-[1000] bg-surface/95 backdrop-blur-sm rounded-lg border border-border shadow-lg overflow-hidden transition-all duration-300"
             style={{ width: legendCollapsed ? 'auto' : '160px' }}>
          {/* Toggle header */}
          <button
            type="button"
            onClick={() => setLegendCollapsed(!legendCollapsed)}
            className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-surface-elevated transition-colors"
            aria-label={legendCollapsed ? 'Expand activity legend' : 'Collapse activity legend'}
            aria-expanded={!legendCollapsed}
          >
            <span className="text-xs font-medium text-foreground flex-1 truncate">Activity Level</span>
            <svg className="h-4 w-4 text-muted shrink-0 transition-transform duration-200"
                 style={{ transform: legendCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)' }}
                 fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          {/* Collapsible content */}
          <div className={`${!legendCollapsed ? 'block' : 'hidden'} overflow-hidden`}>
            <div className="px-3 pb-3 space-y-2 border-t border-border">
              {[
                { ratio: 0.9, label: 'Peak' },
                { ratio: 0.6, label: 'Busy' },
                { ratio: 0.35, label: 'Moderate' },
                { ratio: 0.1, label: 'Quiet' },
              ].map(({ ratio, label }) => {
                const color = getDensityColor(ratio);
                const ringCount = getRingCount(ratio);
                const pulseDuration = PULSE_DURATION;
                const outerSize = 32;
                const middleSize = 21;
                const coreSize = 10;
                // Max scale for pulse expansion - weaker activities fade out sooner
                const maxScale = ratio < 0.25 ? 1.5 : ratio < 0.5 ? 1.8 : ratio < 0.75 ? 2.0 : 2.2;
                // Tier-specific animation class
                const tierClass = ratio < 0.25 ? 'pulse-ring-quiet' :
                                  ratio < 0.5 ? 'pulse-ring-moderate' :
                                  ratio < 0.75 ? 'pulse-ring-busy' : 'pulse-ring-peak';

                let ringsHtml = (
                  <>
                    {/* Outer glow ring - uses tier-specific animation */}
                    <div className={`pulse-ring pulse-ring-outer ${tierClass}`} style={{
                      width: `${outerSize}px`,
                      height: `${outerSize}px`,
                      borderColor: color,
                      animationDuration: `${pulseDuration}s`,
                    }}></div>
                    {/* Middle ring for Busy and Peak */}
                    {ringCount >= 2 && (
                      <div className={`pulse-ring pulse-ring-middle ${tierClass}`} style={{
                        width: `${middleSize}px`,
                        height: `${middleSize}px`,
                        borderColor: color,
                        animationDuration: `${pulseDuration}s`,
                        animationDelay: `${pulseDuration * 0.33}s`,
                      }}></div>
                    )}
                  </>
                );

                return (
                  <div key={label} className="flex items-center gap-2 group">
                    <div className="relative flex h-8 w-8 items-center justify-center shrink-0">
                      {ringsHtml}
                      {/* Core at ~72% opacity with breathe animation (increased 20%) */}
                      <div className="pulse-core" style={{
                        width: `${coreSize}px`,
                        height: `${coreSize}px`,
                        background: color,
                        opacity: 0.72,
                        '--opacity': '0.72',
                        '--color': color,
                      } as CSSProperties}></div>
                    </div>
                    <span className="text-xs text-muted whitespace-nowrap">{label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}