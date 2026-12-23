import type L from 'leaflet';
import type { Spot } from '@/types';

// Shared hover card for the Explore map and the Heatmap.

export const SPOT_POPUP_CLASS = 'sesh-popup';
const CLOSE_DELAY_MS = 220;

/** The hover card only works once the map is zoomed in (clicking a spot zooms to 16). */
export const HOVER_CARD_MIN_ZOOM = 15;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function spotPopupHtml(spot: Pick<Spot, 'id' | 'name' | 'area' | 'liveCount'>): string {
  const live = spot.liveCount > 0;
  return `<div style="min-width:190px;">
      <div class="font-display" style="font-weight:700;font-size:16px;margin-bottom:2px;">${escapeHtml(spot.name)}</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:8px;">${escapeHtml(spot.area)}</div>
      <div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:10px;">
        <span style="width:8px;height:8px;border-radius:9999px;background:${
          live ? 'var(--accent)' : 'var(--border)'
        };"></span>
        ${live ? `${spot.liveCount} skating now` : 'Quiet right now'}
      </div>
      <a href="/spot/${spot.id}" data-sesh-popup-link="${spot.id}" style="
        display:inline-flex;align-items:center;justify-content:center;
        background:var(--foreground);color:var(--background);text-decoration:none;
        padding:9px 16px;border-radius:9999px;font-size:13px;font-weight:600;
      ">View spot</a>
    </div>`;
}

/**
 * Opens the popup while the mouse is over the marker, but only when the map is
 * zoomed in. It stays open while the mouse is over the popup itself so the
 * "View spot" button can be pressed. Touch screens have no hover, so a tap
 * opens it once the map has zoomed in to the spot.
 */
export function bindHoverPopup(map: L.Map, marker: L.Marker, popup: L.Popup): void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const isZoomedIn = () => map.getZoom() >= HOVER_CARD_MIN_ZOOM;

  const cancelClose = () => {
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }
  };
  const open = () => {
    cancelClose();
    if (!isZoomedIn()) return;
    if (!map.hasLayer(popup)) {
      popup.setLatLng(marker.getLatLng());
      popup.openOn(map);
    }
  };
  const scheduleClose = () => {
    cancelClose();
    timer = setTimeout(() => map.closePopup(popup), CLOSE_DELAY_MS);
  };

  // Zooming back out hides the card
  const onZoomEnd = () => {
    if (!isZoomedIn() && map.hasLayer(popup)) map.closePopup(popup);
  };
  map.on('zoomend', onZoomEnd);

  marker.on('mouseover', open);
  marker.on('mouseout', scheduleClose);
  marker.on('click', () => {
    if (!window.matchMedia('(hover: none)').matches) return;
    if (isZoomedIn()) {
      open();
      return;
    }
    // Wait for the zoom that the tap starts, then show the card
    const afterZoom = () => open();
    map.once('zoomend', afterZoom);
    setTimeout(() => map.off('zoomend', afterZoom), 3000);
  });
  marker.on('remove', () => {
    cancelClose();
    map.off('zoomend', onZoomEnd);
    map.closePopup(popup);
  });

  // Same function references each time, so repeated adds never stack listeners.
  popup.on('add', () => {
    const element = popup.getElement();
    element?.addEventListener('mouseenter', cancelClose);
    element?.addEventListener('mouseleave', scheduleClose);
  });
}
