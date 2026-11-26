import { readLibrary } from './library';
import type { LibraryState, Profile } from './types';
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('wearly-private-libraries', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('libraries');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function readDurableLibrary(
  profile: Profile,
): Promise<LibraryState> {
  try {
    const db = await database();
    const stored = await new Promise<LibraryState | undefined>(
      (resolve, reject) => {
        const request = db
          .transaction('libraries', 'readonly')
          .objectStore('libraries')
          .get(profile.id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      },
    );
    db.close();
    if (stored) return stored;
  } catch {
    /* Private mode / unsupported browser: use the existing cache. */
  }
  return readLibrary(profile);
}
export async function persistDurableLibrary(id: string, state: LibraryState) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('libraries', 'readwrite');
      tx.objectStore('libraries').put(state, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
