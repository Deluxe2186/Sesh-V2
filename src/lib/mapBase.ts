import L from 'leaflet';
import {
  MAP_TILE_BACKUP_OPTIONS,
  MAP_TILE_BACKUP_URL,
  MAP_TILE_OPTIONS,
  MAP_TILE_URL,
} from '@/lib/mapTiles';

/**
 * Runs `start` as soon as the element has a size, and returns a cancel.
 *
 * Leaflet needs a real width and height. The map can mount before it has any:
 * a hidden list view, an in-app browser still laying the page out, a tab
 * opened in the background. Checking once and giving up left those people
 * with an empty map for good, so keep looking until there is room.
 */
export function whenSized(el: HTMLElement, start: () => void): () => void {
  const hasSize = () => el.offsetWidth > 0 && el.offsetHeight > 0;
  if (hasSize()) {
    start();
    return () => {};
  }
  // A plain timer rather than ResizeObserver, which older phones lack.
  const timer = window.setInterval(() => {
    if (!hasSize()) return;
    window.clearInterval(timer);
    start();
  }, 200);
  return () => window.clearInterval(timer);
}

/** No picture after this long counts as the server not answering. */
const SILENT_MS = 12000;
/** This many failures in a row counts as the server being down. */
const MAX_FAILURES = 4;
const RETRIES_PER_TILE = 2;

function tileLayer(url: string, options: L.TileLayerOptions): L.TileLayer {
  const layer = L.tileLayer(url, options);

  // Leaflet never asks again for a tile that failed, so one dropped request
  // on a weak signal left a grey square until the map was moved.
  const tries = new WeakMap<HTMLElement, number>();
  layer.on('tileerror', (e: L.TileErrorEvent) => {
    const tile = e.tile as HTMLImageElement;
    const count = tries.get(tile) ?? 0;
    if (count >= RETRIES_PER_TILE) return;
    tries.set(tile, count + 1);
    const { src } = tile;
    window.setTimeout(() => {
      if (tile.isConnected) tile.src = src;
    }, 1500 * (count + 1));
  });
  return layer;
}

interface Source {
  layer: L.TileLayer;
  remove: () => void;
}

/**
 * Adds the map pictures. If the main server fails or stays silent the backup
 * is added on top, and if neither answers `onFailed(true)` is called so the
 * page can say so instead of showing a grey box.
 */
export function addBaseTiles(map: L.Map, onFailed: (failed: boolean) => void) {
  let main: Source | null = null;
  let backup: Source | null = null;
  /** Whether each server is sending pictures right now. */
  let mainWorks = false;
  let backupWorks = false;
  /** Something has gone wrong since the last start, so a retry is worth it. */
  let hadErrors = false;

  /** Adds a layer and reports when it stops, or starts, delivering. */
  function add(layer: L.TileLayer, onDown: () => void, onUp: () => void): Source {
    let failuresInARow = 0;
    let isDown = false;
    let removed = false;
    let silence: number | undefined;

    const down = () => {
      window.clearTimeout(silence);
      hadErrors = true;
      if (isDown || removed) return;
      isDown = true;
      onDown();
    };
    layer.on('tileloadstart', () => {
      // Counted from the first request: a hidden map asks for nothing.
      if (silence === undefined) silence = window.setTimeout(down, SILENT_MS);
    });
    layer.on('tileerror', () => {
      hadErrors = true;
      failuresInARow += 1;
      if (failuresInARow >= MAX_FAILURES) down();
    });
    layer.on('tileload', () => {
      if (removed) return;
      window.clearTimeout(silence);
      failuresInARow = 0;
      isDown = false;
      onUp();
    });
    layer.addTo(map);

    return {
      layer,
      remove() {
        // First, so a timer still running cannot report a layer that is gone.
        removed = true;
        window.clearTimeout(silence);
        layer.remove();
      },
    };
  }

  function addBackup() {
    if (backup) return;
    const layer = tileLayer(MAP_TILE_BACKUP_URL, MAP_TILE_BACKUP_OPTIONS);
    // Once it covers the screen, stop downloading everything twice.
    layer.once('load', () => {
      if (!backupWorks) return;
      main?.remove();
      main = null;
      mainWorks = false;
    });
    backup = add(
      layer,
      () => {
        backupWorks = false;
        // A slow main server may have caught up in the meantime.
        if (!mainWorks) onFailed(true);
      },
      () => {
        backupWorks = true;
        onFailed(false);
      }
    );
  }

  function start() {
    main = add(
      tileLayer(MAP_TILE_URL, MAP_TILE_OPTIONS),
      () => {
        mainWorks = false;
        if (backup && !backupWorks) onFailed(true);
        else addBackup();
      },
      () => {
        mainWorks = true;
        onFailed(false);
      }
    );
  }

  function clear() {
    main?.remove();
    backup?.remove();
    main = null;
    backup = null;
    mainWorks = false;
    backupWorks = false;
  }

  function retry() {
    clear();
    hadErrors = false;
    onFailed(false);
    start();
  }

  // Back from no signal: ask again without waiting for a tap.
  const onOnline = () => {
    if (hadErrors) retry();
  };

  start();
  window.addEventListener('online', onOnline);

  return {
    retry,
    stop() {
      window.removeEventListener('online', onOnline);
      clear();
    },
  };
}
