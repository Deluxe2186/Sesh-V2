'use client';

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useCallback, useEffect, useRef, useMemo, useState } from 'react';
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
}

const DEFAULT_ZOOM = 11;

export default function HeatmapMap({
  spots,
  timeOfDay,
  isWeekend,
  selectedSpotId,
  focusRequest = null,
  onSpotClick,
  height = '100%',
  showCompass = true,
}: HeatmapMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const circlesRef = useRef<Record<string, L.CircleMarker>>({});
  const onSpotClickRef = useRef(onSpotClick);
  const [mapReady, setMapReady] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const { settings } = useSettings();
  const lowDataMode = settings.lowDataMode;

  // Calculate circle radius and opacity based on weeklyVisits
  const maxWeeklyVisits = useMemo(() =>
    Math.max(...spots.map(s => s.weeklyVisits), 1), [spots]);

  // Color scale: soft yellow (quiet) to deep orange (busiest)
  const getColor = useCallback((visits: number) => {
    const ratio = visits / maxWeeklyVisits;
    // Interpolate from soft yellow to deep orange
    const r = Math.round(255);
    const g = Math.round(255 * (1 - ratio * 0.6));
    const b = Math.round(0);
    return `rgb(${r}, ${g}, ${b})`;
  }, [maxWeeklyVisits]);

  // Pixel radius for CircleMarker (stays constant at all zoom levels)
  const getRadius = useCallback((visits: number) => {
    const ratio = visits / maxWeeklyVisits;
    // Pixel radius between 12 and 45 (larger for visibility at all zoom levels)
    return 12 + ratio * 33;
  }, [maxWeeklyVisits]);

  const getOpacity = useCallback((visits: number) => {
    const ratio = visits / maxWeeklyVisits;
    // Opacity between 0.35 and 0.8 (more visible)
    return 0.35 + ratio * 0.45;
  }, [maxWeeklyVisits]);

  useEffect(() => {
    onSpotClickRef.current = onSpotClick;
  }, [onSpotClick]);

  // Initialize map
  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: LAGOS_CENTER,
      zoom: DEFAULT_ZOOM,
      scrollWheelZoom: true, // Enable scroll wheel zoom on desktop
      touchZoom: true, // Enable pinch-to-zoom on mobile
      zoomControl: true, // Keep default zoom buttons
      tap: true, // Enable tap handling
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    setMapReady(true);

    return () => {
      map.remove();
      mapRef.current = null;
      circlesRef.current = {};
    };
  }, []);

  // Function to reset map to show all spots
  const resetToAllSpots = () => {
    const map = mapRef.current;
    if (!map || spots.length === 0) return;

    const bounds = L.latLngBounds(
      spots.map((spot) => [spot.lat, spot.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: DEFAULT_ZOOM });
  };

  // Update circles when spots, timeOfDay, or isWeekend changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove circles that no longer exist in the filtered set
    Object.keys(circlesRef.current).forEach((id) => {
      if (!spots.some((s) => s.id === id)) {
        circlesRef.current[id].remove();
        delete circlesRef.current[id];
      }
    });

    // Add or refresh circles for current spots
    spots.forEach((spot) => {
      const isSelected = spot.id === selectedSpotId;

      // Use busyByTime for the selected time of day, or weeklyVisits as fallback
      const timeVisits = spot.busyByTime[timeOfDay];
      // If weekend, average Saturday and Sunday from busyByDay
      const dayVisits = isWeekend
        ? (spot.busyByDay[5] + spot.busyByDay[6]) / 2
        : spot.busyByDay.slice(0, 5).reduce((a, b) => a + b, 0) / 5;

      // Weight the visits based on time of day and day type
      const weight = isWeekend ? 0.7 : 0.3;
      const effectiveVisits = timeVisits * weight + dayVisits * (1 - weight);

      // Also consider weeklyVisits as a base
      const finalVisits = Math.max(effectiveVisits, spot.weeklyVisits * 0.1);

      const color = getColor(finalVisits);
      const radius = getRadius(finalVisits);
      const opacity = getOpacity(finalVisits);

      if (!circlesRef.current[spot.id]) {
        const circle = L.circleMarker([spot.lat, spot.lng], {
          radius,
          color: '#FF5A1F',
          fillColor: color,
          fillOpacity: opacity,
          weight: isSelected ? 2 : 1,
          opacity: isSelected ? 0.9 : 0.6,
          className: 'heatmap-circle',
        }).addTo(map);

        circle.on('click', () => onSpotClickRef.current(spot.id));

        // Add hover effect
        circle.on('mouseover', () => {
          setHoveredId(spot.id);
          circle.setStyle({ weight: 3, opacity: 0.9 });
        });
        circle.on('mouseout', () => {
          setHoveredId((current) => current === spot.id ? null : current);
          circle.setStyle({
            weight: spot.id === selectedSpotId ? 2 : 1,
            opacity: spot.id === selectedSpotId ? 0.9 : 0.6
          });
        });

        circlesRef.current[spot.id] = circle;
      } else {
        // Update existing circle
        circlesRef.current[spot.id].setLatLng([spot.lat, spot.lng]);
        circlesRef.current[spot.id].setRadius(radius);
        circlesRef.current[spot.id].setStyle({
          fillColor: color,
          fillOpacity: opacity,
          weight: isSelected || hoveredId === spot.id ? 3 : isSelected ? 2 : 1,
          opacity: isSelected || hoveredId === spot.id ? 0.9 : 0.6,
        });
      }
    });
  }, [spots, timeOfDay, isWeekend, selectedSpotId, hoveredId, mapReady, onSpotClick, getColor, getRadius, getOpacity]);

  // Focus spot selections from either the map or the ranked list.
  useEffect(() => {
    const map = mapRef.current;
    const selectedId = focusRequest?.id ?? selectedSpotId;
    if (!map || !selectedId) return;

    const spot = spots.find((candidate) => candidate.id === selectedId);
    if (spot) {
      map.flyTo([spot.lat, spot.lng], 16, { animate: true, duration: 0.8 });
    }
  }, [focusRequest, selectedSpotId, spots, mapReady]);

  return (
    <div
      style={{ height, width: '100%' }}
      className={cn(
        'relative z-0 isolate overflow-hidden rounded-[12px] border',
        lowDataMode && 'heatmap-low-data'
      )}
    >
      <div ref={containerRef} className="h-full w-full" />
      <MapLocationControl map={mapRef.current} />
      {showCompass && mapReady && spots.length > 0 && (
        <button
          type="button"
          onClick={resetToAllSpots}
          className="absolute top-4 right-4 lg:top-6 lg:right-6 z-[1000] inline-flex items-center justify-center rounded-full bg-surface px-3 py-2 text-sm font-medium text-foreground shadow-lg border border-border transition-all hover:bg-surface-elevated focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 dark:bg-surface-dark dark:hover:bg-surface-elevated-dark"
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