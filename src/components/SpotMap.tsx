import 'leaflet/dist/leaflet.css';
import { NIGERIA_LEAFLET_BOUNDS, NIGERIA_MIN_ZOOM } from '@/lib/location';

import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { SPOT_POPUP_CLASS, bindHoverPopup, spotPopupHtml } from '@/lib/spotPopup';
import MapLocationControl from '@/components/MapLocationControl';
import { addBaseTiles, whenSized } from '@/lib/mapBase';
import { MapTilesNotice } from '@/components/MapStatus';
import type { Spot } from '@/types';

interface SpotMapProps {
  spots: Spot[];
  selectedId?: string | null;
  focusRequest?: { id: string; request: number } | null;
  hoveredId?: string | null;
  onSelect?: (id: string) => void;
  onHover?: (id: string | null) => void;
  onView?: (id: string) => void;
  height?: string;
  showLocateMe?: boolean;
  onLocateMe?: (lat: number, lng: number) => void;
  showCompass?: boolean;
  /** Turn off where the page already shows the spot's details. */
  showHoverCard?: boolean;
  fullBleed?: boolean;
  /** Pixels to move a focused spot away from the centre: [right, down]. */
  getFocusOffset?: () => [number, number];
}

const LAGOS_CENTER: [number, number] = [6.5244, 3.3792];
const DEFAULT_ZOOM = 11;

export default function SpotMap({
  spots,
  selectedId = null,
  focusRequest = null,
  hoveredId = null,
  onSelect,
  onHover,
  onView,
  height = '100%',
  showLocateMe = true,
  onLocateMe,
  showCompass = true,
  showHoverCard = true,
  fullBleed = false,
  getFocusOffset,
}: SpotMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const popupsRef = useRef<Record<string, L.Popup>>({});
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);
  const onViewRef = useRef(onView);
  const [containerReady, setContainerReady] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);
  const retryTilesRef = useRef<() => void>(() => {});

  useEffect(() => {
    onSelectRef.current = onSelect;
    onHoverRef.current = onHover;
    onViewRef.current = onView;
  });

  // Start the map once its container has a size (see whenSized).
  const [sized, setSized] = useState(false);
  useEffect(() => {
    if (!containerRef.current) return;
    return whenSized(containerRef.current, () => setSized(true));
  }, []);

  // Initialize map once when container is ready
  useEffect(() => {
    if (!sized || mapRef.current || !containerRef.current) return;

    const map = L.map(containerRef.current, {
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

    const tiles = addBaseTiles(map, setTilesFailed);
    retryTilesRef.current = tiles.retry;

    mapRef.current = map;
    setContainerReady(true);

    // The map can start hidden (phone list view). Re-measure when it appears.
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (mapRef.current) {
              mapRef.current.invalidateSize();
            }
          })
        : null;
    observer?.observe(containerRef.current);

    return () => {
      observer?.disconnect();
      tiles.stop();
      if (mapRef.current) {
        mapRef.current.remove();
      }
      mapRef.current = null;
      markersRef.current = {};
      popupsRef.current = {};
    };
  }, [sized]);

  // Function to reset map to show all spots
  const resetToAllSpots = () => {
    const map = mapRef.current;
    if (!map || spots.length === 0) return;

    const bounds = L.latLngBounds(
      spots.map((spot) => [spot.lat, spot.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: DEFAULT_ZOOM });
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusRequest) return;

    const spot = spots.find((candidate) => candidate.id === focusRequest.id);
    if (!spot) return;

    const [dx, dy] = getFocusOffset?.() ?? [0, 0];
    const center = map.unproject(map.project([spot.lat, spot.lng], 16).subtract([dx, dy]), 16);
    map.flyTo(center, 16, { animate: true, duration: 0.8 });
  }, [focusRequest, spots, containerReady]);

  function buildIcon(spot: Spot): L.DivIcon {
    const isSelected = spot.id === selectedId;
    const isHovered = spot.id === hoveredId;
    const isLive = spot.liveCount > 0;

    const size = isSelected ? 36 : isHovered ? 34 : 26;
    const bg = isSelected ? '#FF5A1F' : isLive ? '#FFFFFF' : '#9A9AA2';
    const color = isSelected || !isLive ? '#FFFFFF' : '#FF5A1F';
    const border = isHovered ? '3px solid #FF5A1F' : '2px solid #FFFFFF';
    const classes = [
      'sesh-dot',
      isLive ? 'sesh-dot--live' : '',
      isSelected ? 'sesh-dot--selected' : '',
    ]
      .filter(Boolean)
      .join(' ');

    // The dot is rebuilt when its spot is hovered or selected. If that happens
    // mid-tap, Firefox drops the tap because the dot it began on is gone, so the
    // dot lets taps through to the marker around it, which stays.
    return L.divIcon({
      className: 'sesh-marker',
      html: `<span class="${classes}" style="pointer-events:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;border-radius:50%;font-weight:700;line-height:1;width:${size}px;height:${size}px;background:${bg};color:${color};border:${border};box-shadow:0 1px 3px rgba(0,0,0,0.25);">${spot.liveCount}</span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    });
  }

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Rebuild icons for state changes without recreating markers.
    map.whenReady(() => {
      spots.forEach((spot) => {
        const existing = markersRef.current[spot.id];
        if (existing) {
          existing.setIcon(buildIcon(spot));
        }
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, hoveredId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove markers that no longer exist in the filtered set.
    Object.keys(markersRef.current).forEach((id) => {
      if (!spots.some((s) => s.id === id)) {
        markersRef.current[id].remove();
        delete markersRef.current[id];
        delete popupsRef.current[id];
      }
    });

    // Add or refresh markers for current spots.
    map.whenReady(() => {
      spots.forEach((spot) => {
        let marker = markersRef.current[spot.id];
        if (!marker) {
          marker = L.marker([spot.lat, spot.lng], { icon: buildIcon(spot) }).addTo(map);
          marker.on('click', () => onSelectRef.current?.(spot.id));
          marker.on('mouseover', () => onHoverRef.current?.(spot.id));
          marker.on('mouseout', () => onHoverRef.current?.(null));
          markersRef.current[spot.id] = marker;

          // The card shows on hover, not on click.
          if (showHoverCard) {
            const popup = L.popup({
              className: SPOT_POPUP_CLASS,
              closeButton: false,
              offset: [0, -14],
            }).setContent(spotPopupHtml(spot));
            bindHoverPopup(map, marker, popup);
            popupsRef.current[spot.id] = popup;
          }
        } else {
          marker.setIcon(buildIcon(spot));
        }
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // containerReady: the map may start after the spots have arrived.
  }, [spots, containerReady]);

  // Handle popup link clicks via event delegation on the map container.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function handleClick(e: MouseEvent) {
      const target = (e.target as HTMLElement)?.closest(
        '[data-sesh-popup-link]'
      ) as HTMLElement | null;
      if (target) {
        e.preventDefault();
        const id = target.getAttribute('data-sesh-popup-link');
        if (id) onViewRef.current?.(id);
      }
    }

    container.addEventListener('click', handleClick);
    return () => container.removeEventListener('click', handleClick);
  }, []);

  return (
    <div
      style={{ height, width: '100%' }}
      className={`relative z-0 isolate overflow-hidden ${fullBleed ? '' : 'rounded-[12px] border'}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      {tilesFailed && <MapTilesNotice onRetry={() => retryTilesRef.current()} />}
      {showLocateMe && <MapLocationControl map={mapRef.current} onLocateMe={onLocateMe} />}
      {showCompass && containerReady && spots.length > 0 && (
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
