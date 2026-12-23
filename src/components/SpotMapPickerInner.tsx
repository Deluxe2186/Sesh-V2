'use client';

import React from 'react';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Maximize } from 'lucide-react';
// Without this the tiles have no positioning rules and the map renders in
// staggered strips. The other two maps import it; this one never did, so it
// only looked right after visiting a page that had already pulled it in.
import 'leaflet/dist/leaflet.css';
import { cn } from '@/lib/utils';
import { NIGERIA_LEAFLET_BOUNDS, NIGERIA_MIN_ZOOM } from '@/lib/location';
import MapLocationControl from '@/components/MapLocationControl';

interface SpotMapPickerInnerProps {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
  approximate: boolean;
  disabled: boolean;
  height: string;
  onError: (error: string | null) => void;
  showLocateMe?: boolean;
  onLocateMe?: (lat: number, lng: number) => void;
  showCompass?: boolean;
}

const LAGOS_CENTER: [number, number] = [6.5244, 3.3792];
const DEFAULT_ZOOM = 11;

export default function SpotMapPickerInner({
  lat,
  lng,
  onChange,
  approximate,
  disabled,
  height,
  onError,
  showLocateMe = true,
  onLocateMe,
  showCompass = true,
}: SpotMapPickerInnerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const hasCenteredRef = useRef(false);
  const onChangeRef = useRef(onChange);
  const [mapReady, setMapReady] = useState(false);

  // Keep onChangeRef current
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Re-runs init once the container actually has a height. Without this a
  // picker that mounts hidden (a wizard step, or the review form opening)
  // bails out on the first pass and never builds a map at all.
  const [containerHasSize, setContainerHasSize] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    if (container.offsetHeight > 0) {
      setContainerHasSize(true);
      return;
    }
    const watcher = new ResizeObserver(() => {
      if (container.offsetHeight > 0) setContainerHasSize(true);
    });
    watcher.observe(container);
    return () => watcher.disconnect();
  }, []);

  // Creates the pin, or moves it if it already exists. Used both by a click
  // and when the picker opens on a spot that already has a location.
  const placeMarker = (markerLat: number, markerLng: number) => {
    const map = mapRef.current;
    if (!map) return;

    if (markerRef.current) {
      markerRef.current.setLatLng([markerLat, markerLng]);
      return;
    }

    const markerIcon = L.divIcon({
      className: 'sesh-marker',
      html: '<div style="width:28px;height:28px;background:var(--foreground);border:3px solid var(--surface);border-radius:50%;box-shadow:0 0 0 6px rgb(var(--foreground-rgb) / 0.18),0 2px 8px rgba(0,0,0,0.3)"></div>',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    markerRef.current = L.marker([markerLat, markerLng], { icon: markerIcon }).addTo(map);
  };

  // Initialize map once when container is ready
  useEffect(() => {
    const container = containerRef.current;
    if (!container || container.offsetHeight === 0) return;

    const map = L.map(container, {
      center: LAGOS_CENTER,
      zoom: DEFAULT_ZOOM,
      // Keep the view inside Nigeria: dragging past the edge springs back.
      maxBounds: NIGERIA_LEAFLET_BOUNDS,
      maxBoundsViscosity: 1,
      minZoom: NIGERIA_MIN_ZOOM,
      scrollWheelZoom: true, // Enable scroll wheel zoom on desktop
      touchZoom: true, // Enable pinch-to-zoom on mobile
      zoomControl: true, // Keep default zoom buttons
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    map.whenReady(() => {
      setMapReady(true);

      map.on('click', (e: L.LeafletMouseEvent) => {
        const newLat = e.latlng.lat;
        const newLng = e.latlng.lng;
        onChangeRef.current?.(newLat, newLng);
        placeMarker(newLat, newLng);
      });
    });

    // The picker mounts inside a wizard step and, in the review queue, inside
    // a form that opens on a click. Leaflet measures the container once at
    // init, so without this it lays tiles out for the wrong size and the map
    // renders in broken strips.
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (mapRef.current === map) map.invalidateSize();
          })
        : null;
    observer?.observe(container);

    // One pass after layout settles, for browsers that fire no resize at all.
    const settle = window.setTimeout(() => {
      if (mapRef.current === map) map.invalidateSize();
    }, 150);

    return () => {
      observer?.disconnect();
      window.clearTimeout(settle);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [containerHasSize]);

  // Function to reset map to default Lagos view
  const resetToDefault = () => {
    const map = mapRef.current;
    if (!map) return;
    map.setView(LAGOS_CENTER, DEFAULT_ZOOM, { animate: true });
  };

  // Show where the spot already is, so a reviewer can see what they are
  // correcting before they pick somewhere new.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (lat === null || lng === null) return;

    placeMarker(lat, lng);

    // Only on the first fix, or every click would drag the view back.
    if (hasCenteredRef.current) return;
    hasCenteredRef.current = true;
    try {
      map.setView([lat, lng], 16);
    } catch (err) {
      console.warn('setView failed:', err);
    }
    // placeMarker reads refs only, so it does not belong in the deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, mapReady]);

  return (
    <div
      style={{ height, width: '100%' }}
      className={cn('relative z-0 isolate overflow-hidden rounded-[20px] border', disabled && 'opacity-50 pointer-events-none')}
    >
      <div
        ref={containerRef}
        style={{ height, width: '100%' }}
        className="h-full w-full"
      />
      {showLocateMe && mapReady && <MapLocationControl map={mapRef.current} onLocateMe={onLocateMe} />}
      {showCompass && mapReady && (
        <button
          type="button"
          onClick={resetToDefault}
          className="absolute right-4 top-4 z-[1000] inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border bg-surface text-foreground shadow-md transition-colors hover:bg-secondary"
          aria-label="Reset view to Lagos"
          title="Reset view to Lagos"
        >
          <Maximize className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}