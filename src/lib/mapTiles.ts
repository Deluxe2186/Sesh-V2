/**
 * The one place that says where map images come from. To switch provider,
 * change the values here, and update the provider named in the privacy page.
 *
 * Keep this file free of Leaflet imports: layout.tsx reads it on the server,
 * and Leaflet only works in a browser.
 */
export const MAP_TILE_ORIGIN = 'https://tile.openstreetmap.org';

export const MAP_TILE_URL = `${MAP_TILE_ORIGIN}/{z}/{x}/{y}.png`;

/**
 * Used only when the main address fails or does not answer. Run by
 * OpenStreetMap France, on separate servers.
 */
export const MAP_TILE_BACKUP_URL = 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png';

/** Ready to pass to L.tileLayer. The attribution is required by OpenStreetMap. */
export const MAP_TILE_OPTIONS = {
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
  // OpenStreetMap answers "Access blocked" when it is not told which site is
  // asking, and some in-app browsers leave that out unless told otherwise.
  referrerPolicy: 'strict-origin-when-cross-origin' as const,
};

export const MAP_TILE_BACKUP_OPTIONS = {
  ...MAP_TILE_OPTIONS,
  attribution: `${MAP_TILE_OPTIONS.attribution}, <a href="https://www.hotosm.org/">HOT</a>, <a href="https://www.openstreetmap.fr/">OSM France</a>`,
};
