/**
 * The one place that says where map images come from. To switch provider,
 * change the values here, and update the provider named in the privacy page.
 *
 * Keep this file free of Leaflet imports: layout.tsx reads it on the server,
 * and Leaflet only works in a browser.
 */
export const MAP_TILE_ORIGIN = 'https://tile.openstreetmap.org';

export const MAP_TILE_URL = `${MAP_TILE_ORIGIN}/{z}/{x}/{y}.png`;

/** Ready to pass to L.tileLayer. The attribution is required by OpenStreetMap. */
export const MAP_TILE_OPTIONS = {
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
};
