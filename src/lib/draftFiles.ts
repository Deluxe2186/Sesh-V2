'use client';

/**
 * Keeps the photo and video bytes of a saved spot draft.
 *
 * Drafts live in localStorage, which only holds text: a Blob put through
 * JSON.stringify comes back as `{}`. Sending a draft later then uploaded the
 * two characters "{}" in place of each photo and the submission failed. The
 * bytes go to IndexedDB instead, keyed by draft id, and are put back onto the
 * draft's files when it is opened or sent.
 */

const DB_NAME = 'sesh-drafts';
const STORE = 'files';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      // Private browsing on some phones refuses IndexedDB: carry on without.
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  const db = await openDb();
  if (!db) return undefined;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req ? req.result : undefined);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

/** Save the bytes of each file, in order. Missing entries are stored as null. */
export async function putDraftBlobs(draftId: string, blobs: (Blob | undefined)[]): Promise<boolean> {
  try {
    const stored = blobs.map((b) => (b instanceof Blob ? b : null));
    const db = await openDb();
    if (!db) return false;
    db.close();
    await run('readwrite', (s) => s.put(stored, draftId));
    return true;
  } catch {
    return false;
  }
}

/** The bytes saved for a draft, in file order, or [] if there are none. */
export async function getDraftBlobs(draftId: string): Promise<(Blob | null)[]> {
  try {
    const result = await run<(Blob | null)[] | undefined>('readonly', (s) => s.get(draftId));
    return Array.isArray(result) ? result : [];
  } catch {
    return [];
  }
}

export async function deleteDraftBlobs(draftId: string): Promise<void> {
  try {
    await run('readwrite', (s) => s.delete(draftId));
  } catch {
    // Nothing to clean up, or storage unavailable.
  }
}
