declare global {
  interface Window {
    /** Set by the boot script in the root layout. Reloads at most once. */
    __seshReloadOnce?: () => boolean;
    /** Set by the boot script. Tells it that React has taken over the page. */
    __seshStarted?: () => void;
  }
}

/**
 * Loads part of the app, trying again when the download fails. A single
 * dropped request used to break the map until the page was refreshed by hand.
 *
 * If it still fails the file is probably gone, because a new version of the
 * site went live while this page was open. Reloading picks up the new one.
 * Pass reload: false on pages with a form, where that would lose typed text.
 */
export function retryImport<T>(
  load: () => Promise<T>,
  { reload = true, triesLeft = 3 }: { reload?: boolean; triesLeft?: number } = {}
): Promise<T> {
  return load().catch((error) => {
    if (triesLeft <= 1) {
      if (reload) window.__seshReloadOnce?.();
      throw error;
    }
    return new Promise<void>((resolve) => {
      window.setTimeout(resolve, 1000 * (4 - triesLeft));
    }).then(() => retryImport(load, { reload, triesLeft: triesLeft - 1 }));
  });
}

/**
 * For error screens: when the page broke because one of the app's files did
 * not download, a reload usually fixes it, so do that once without asking.
 */
export function reloadIfFileMissing(error: Error | undefined): void {
  if (/Loading (CSS )?chunk/i.test(error?.message ?? '')) window.__seshReloadOnce?.();
}
