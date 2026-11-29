'use client';

import React from 'react';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { cn } from '@/lib/utils';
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
  const onChangeRef = useRef(onChange);
  const [mapReady, setMapReady] = useState(false);

  // Keep onChangeRef current
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Initialize map once when container is ready
  useEffect(() => {
    const container = containerRef.current;
    if (!container || container.offsetHeight === 0) return;

    const map = L.map(container, {
      center: LAGOS_CENTER,
      zoom: DEFAULT_ZOOM,
      scrollWheelZoom: true, // Enable scroll wheel zoom on desktop
      touchZoom: true, // Enable pinch-to-zoom on mobile
      zoomControl: true, // Keep default zoom buttons
      tap: true, // Enable tap handling
      attributionControl: false,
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

        // Update marker position
        if (markerRef.current) {
          markerRef.current.setLatLng([newLat, newLng]);
        } else if (mapRef.current) {
          const markerIcon = L.divIcon({
            className: 'sesh-marker',
            html: `
              <div style="
                width: 28px;
                height: 28px;
                background: #FF5A1F;
                border: 3px solid #FFFFFF;
                border-radius: 50%;
                box-shadow: 0 2px 8px rgba(0,0,0,0.3);
              " />
            `,
            iconSize: [28, 28],
            iconAnchor: [14, 14],
          });
          markerRef.current = L.marker([newLat, newLng], { icon: markerIcon }).addTo(mapRef.current!);
        }
      });
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Function to reset map to default Lagos view
  const resetToDefault = () => {
    const map = mapRef.current;
    if (!map) return;
    map.setView(LAGOS_CENTER, DEFAULT_ZOOM, { animate: true });
  };

  // Initialize map with location if provided
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (lat !== null && lng !== null) {
      const initialZoom = 16;
      try {
        map.setView([lat, lng], initialZoom);
      } catch (err) {
        console.warn('setView failed:', err);
      }
    }
  }, [lat, lng, mapReady]);

  return (
    <div
      style={{ height, width: '100%' }}
      className={cn('relative z-0 isolate overflow-hidden rounded-[12px] border', disabled && 'opacity-50 pointer-events-none')}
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
          className="absolute top-4 right-4 lg:top-6 lg:right-6 z-[1000] inline-flex items-center justify-center rounded-full bg-surface px-3 py-2 text-sm font-medium text-foreground shadow-lg border border-border transition-all hover:bg-surface-elevated focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 dark:bg-surface-dark dark:hover:bg-surface-elevated-dark"
          aria-label="Reset view to Lagos"
          title="Reset view to Lagos"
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