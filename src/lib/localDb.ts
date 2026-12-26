// Typed native IndexedDB storage layer with schema versioning and strict per-profile isolation.
// Every collection record is keyed by `${profileId}:${id}` AND indexed by `profileId`.

export const DB_NAME = 'youmi_local_db';
export const DB_VERSION = 2;

export const COLLECTION_STORES = [
  'tasks',
  'events',
  'water_logs',
  'habits',
  'habit_logs',
  'journal_entries',
  'journal_notebooks',
  'journal_pages',
  'goals',
  'milestones',
  'vision_items',
  'wellness_logs',
  'sleep_logs',
  'workouts',
  'meals',
  'grocery_items',
  'transactions',
  'budgets',
  'notes',
  'focus_sessions',
  'prayer_logs',
  'quran_readings',
  'quran_bookmarks',
  'adhkar_logs',
  'adhkar_favorites',
  'personal_duas',
  'ibadah_reflections',
] as const;

export type CollectionStoreName = (typeof COLLECTION_STORES)[number];

export interface LocalProfileRecord {
  id: string;
  displayName: string;
  avatarColor: string;
  createdAt: string;
  updatedAt: string;
  lastActiveAt: string;
  pinEnabled: boolean;
  pinSalt: string;
  pinHash: string;
  pinIterations: number;
  cloudAccountUid?: string;
  cloudAccountEmail?: string;
  cloudMigratedAt?: string;
}

export interface SyncStateRecord {
  profileId: string;
  cloudUid: string;
  status: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt?: string;
  lastError?: string;
  lastImportedCounts?: Record<string, number>;
}

export type ScopedRecord<T extends {id: number}> = T & {
  pk: string;
  profileId: string;
};

export class LocalStorageError extends Error {
  code: 'UNAVAILABLE' | 'QUOTA_EXCEEDED' | 'OWNERSHIP_VIOLATION' | 'IO_ERROR';
  constructor(
    message: string,
    code: LocalStorageError['code'] = 'IO_ERROR',
    cause?: unknown,
  ) {
    super(message);
    this.name = 'LocalStorageError';
    this.code = code;
    if (cause !== undefined) {
      (this as Error & {cause?: unknown}).cause = cause;
    }
  }
}

export function makeScopedKey(profileId: string, id: number): string {
  if (!profileId || !profileId.trim()) {
    throw new LocalStorageError('Missing local profile identifier.', 'OWNERSHIP_VIOLATION');
  }
  return `${profileId}:${id}`;
}

function wrapError(err: unknown, fallback: string): LocalStorageError {
  if (err instanceof LocalStorageError) return err;
  const domName = err instanceof DOMException ? err.name : '';
  if (domName === 'QuotaExceededError') {
    return new LocalStorageError(
      'Your browser storage is full. Please remove large journal images or back up your space.',
      'QUOTA_EXCEEDED',
      err,
    );
  }
  return new LocalStorageError(fallback, 'IO_ERROR', err);
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function openLocalDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(
        new LocalStorageError(
          'Local storage (IndexedDB) is not available in this browser.',
          'UNAVAILABLE',
        ),
      );
      return;
    }

    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(wrapError(err, 'Could not open your local YOUMI storage.'));
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('profiles')) {
        db.createObjectStore('profiles', {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', {keyPath: 'key'});
      }
      if (!db.objectStoreNames.contains('counters')) {
        db.createObjectStore('counters', {keyPath: 'key'});
      }
      if (!db.objectStoreNames.contains('sync_state')) {
        db.createObjectStore('sync_state', {keyPath: 'profileId'});
      }
      if (!db.objectStoreNames.contains('preferences')) {
        db.createObjectStore('preferences', {keyPath: 'profileId'});
      }
      if (!db.objectStoreNames.contains('ibadah_settings')) {
        db.createObjectStore('ibadah_settings', {keyPath: 'profileId'});
      }
      // Additive v2 stores for روح يومي | My Daily Spiritual Companion
      if (!db.objectStoreNames.contains('companion_settings')) {
        db.createObjectStore('companion_settings', {keyPath: 'profileId'});
      }
      if (!db.objectStoreNames.contains('prayer_times_cache')) {
        db.createObjectStore('prayer_times_cache', {keyPath: 'profileId'});
      }
      for (const storeName of COLLECTION_STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          const store = db.createObjectStore(storeName, {keyPath: 'pk'});
          store.createIndex('by_profile', 'profileId', {unique: false});
        }
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(wrapError(request.error, 'Could not initialize your local YOUMI storage.'));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(
        new LocalStorageError(
          'Local storage upgrade is waiting on another YOUMI tab. Please close extra tabs and refresh.',
          'IO_ERROR',
        ),
      );
    };
  });

  return dbPromise;
}

export function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(wrapError(req.error, 'Local storage operation failed.'));
  });
}

export function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(wrapError(tx.error, 'Could not save changes to local storage.'));
    tx.onabort = () => reject(wrapError(tx.error, 'Local storage transaction was interrupted.'));
  });
}

export async function getRaw<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  const db = await openLocalDb();
  const tx = db.transaction(storeName, 'readonly');
  const result = await reqToPromise<T | undefined>(tx.objectStore(storeName).get(key));
  await txDone(tx);
  return result;
}

export async function getAllRaw<T>(storeName: string): Promise<T[]> {
  const db = await openLocalDb();
  const tx = db.transaction(storeName, 'readonly');
  const result = await reqToPromise<T[]>(tx.objectStore(storeName).getAll());
  await txDone(tx);
  return result;
}

export async function putRaw<T>(storeName: string, value: T): Promise<void> {
  const db = await openLocalDb();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(value);
  await txDone(tx);
}

export async function deleteRaw(storeName: string, key: IDBValidKey): Promise<void> {
  const db = await openLocalDb();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(key);
  await txDone(tx);
}

// Strict profile-scoped collection helpers
export async function listByProfile<T extends {id: number}>(
  storeName: CollectionStoreName,
  profileId: string,
): Promise<T[]> {
  const db = await openLocalDb();
  const tx = db.transaction(storeName, 'readonly');
  const index = tx.objectStore(storeName).index('by_profile');
  const rows = await reqToPromise<Array<ScopedRecord<T>>>(index.getAll(profileId));
  await txDone(tx);
  // Defense-in-depth ownership filter & strip internal pk/profileId before returning to views
  return rows
    .filter((row) => row.profileId === profileId)
    .map(({pk: _pk, profileId: _pid, ...rest}) => rest as unknown as T);
}

export async function getScopedItem<T extends {id: number}>(
  storeName: CollectionStoreName,
  profileId: string,
  id: number,
): Promise<T | null> {
  const row = await getRaw<ScopedRecord<T>>(storeName, makeScopedKey(profileId, id));
  if (!row) return null;
  if (row.profileId !== profileId) {
    throw new LocalStorageError('Access denied for this local profile.', 'OWNERSHIP_VIOLATION');
  }
  const {pk: _pk, profileId: _pid, ...rest} = row;
  return rest as unknown as T;
}

export async function putScopedItem<T extends {id: number}>(
  storeName: CollectionStoreName,
  profileId: string,
  item: T,
): Promise<T> {
  const pk = makeScopedKey(profileId, item.id);
  const db = await openLocalDb();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  const existing = await reqToPromise<ScopedRecord<T> | undefined>(store.get(pk));
  if (existing && existing.profileId !== profileId) {
    tx.abort();
    throw new LocalStorageError('Access denied for this local profile.', 'OWNERSHIP_VIOLATION');
  }
  const record: ScopedRecord<T> = {
    ...item,
    pk,
    profileId,
  };
  store.put(record);
  await txDone(tx);
  return item;
}

export async function patchScopedItem<T extends {id: number}>(
  storeName: CollectionStoreName,
  profileId: string,
  id: number,
  patch: Partial<T>,
): Promise<T | null> {
  const pk = makeScopedKey(profileId, id);
  const db = await openLocalDb();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  const existing = await reqToPromise<ScopedRecord<T> | undefined>(store.get(pk));
  if (!existing) {
    await txDone(tx);
    return null;
  }
  if (existing.profileId !== profileId) {
    tx.abort();
    throw new LocalStorageError('Access denied for this local profile.', 'OWNERSHIP_VIOLATION');
  }
  const updated: ScopedRecord<T> = {
    ...existing,
    ...patch,
    id: existing.id,
    pk,
    profileId,
  };
  store.put(updated);
  await txDone(tx);
  const {pk: _pk, profileId: _pid, ...rest} = updated;
  return rest as unknown as T;
}

export async function deleteScopedItem(
  storeName: CollectionStoreName,
  profileId: string,
  id: number,
): Promise<boolean> {
  const pk = makeScopedKey(profileId, id);
  const db = await openLocalDb();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  const existing = await reqToPromise<ScopedRecord<{id: number}> | undefined>(store.get(pk));
  if (!existing) {
    await txDone(tx);
    return false;
  }
  if (existing.profileId !== profileId) {
    tx.abort();
    throw new LocalStorageError('Access denied for this local profile.', 'OWNERSHIP_VIOLATION');
  }
  store.delete(pk);
  await txDone(tx);
  return true;
}

export async function nextScopedId(
  storeName: CollectionStoreName,
  profileId: string,
): Promise<number> {
  const counterKey = `${profileId}:${storeName}`;
  const db = await openLocalDb();
  const tx = db.transaction('counters', 'readwrite');
  const store = tx.objectStore('counters');
  const existing = await reqToPromise<{key: string; value: number} | undefined>(store.get(counterKey));
  const nextVal = (existing?.value ?? 0) + 1;
  store.put({key: counterKey, value: nextVal});
  await txDone(tx);
  return nextVal;
}

export async function clearProfileCollectionData(profileId: string): Promise<void> {
  const db = await openLocalDb();
  const tx = db.transaction([...COLLECTION_STORES], 'readwrite');
  for (const storeName of COLLECTION_STORES) {
    const store = tx.objectStore(storeName);
    const index = store.index('by_profile');
    const keys = await reqToPromise<IDBValidKey[]>(index.getAllKeys(profileId));
    for (const key of keys) {
      store.delete(key);
    }
  }
  await txDone(tx);
}

export async function wipeAllProfileRecords(profileId: string): Promise<void> {
  const db = await openLocalDb();
  const stores = [
    ...COLLECTION_STORES,
    'preferences',
    'ibadah_settings',
    'companion_settings',
    'prayer_times_cache',
    'sync_state',
    'profiles',
    'counters',
  ];
  const tx = db.transaction(stores, 'readwrite');
  for (const storeName of COLLECTION_STORES) {
    const store = tx.objectStore(storeName);
    const index = store.index('by_profile');
    const keys = await reqToPromise<IDBValidKey[]>(index.getAllKeys(profileId));
    for (const key of keys) {
      store.delete(key);
    }
  }
  tx.objectStore('preferences').delete(profileId);
  tx.objectStore('ibadah_settings').delete(profileId);
  tx.objectStore('companion_settings').delete(profileId);
  tx.objectStore('prayer_times_cache').delete(profileId);
  tx.objectStore('sync_state').delete(profileId);
  tx.objectStore('profiles').delete(profileId);
  const countersStore = tx.objectStore('counters');
  const counterPrefix = `${profileId}:`;
  const allCounters = await reqToPromise<Array<{key: string; value: number}>>(countersStore.getAll());
  for (const c of allCounters) {
    if (c.key.startsWith(counterPrefix)) {
      countersStore.delete(c.key);
    }
  }
  await txDone(tx);
}

export async function putBatchScopedInTx(
  profileId: string,
  collections: Partial<Record<CollectionStoreName, Array<{id: number}>>>,
): Promise<void> {
  const storeNames = Object.keys(collections) as CollectionStoreName[];
  if (storeNames.length === 0) return;

  const db = await openLocalDb();
  const tx = db.transaction([...storeNames, 'counters'], 'readwrite');
  const countersStore = tx.objectStore('counters');

  for (const storeName of storeNames) {
    const items = collections[storeName] ?? [];
    const store = tx.objectStore(storeName);
    let maxId = 0;
    for (const item of items) {
      const pk = makeScopedKey(profileId, item.id);
      store.put({...item, pk, profileId});
      if (item.id > maxId) maxId = item.id;
    }
    if (maxId > 0) {
      const counterKey = `${profileId}:${storeName}`;
      const existing = await reqToPromise<{key: string; value: number} | undefined>(
        countersStore.get(counterKey),
      );
      if (!existing || existing.value < maxId) {
        countersStore.put({key: counterKey, value: maxId});
      }
    }
  }
  await txDone(tx);
}

export async function estimateStorageUsage(): Promise<{usageBytes: number; quotaBytes: number} | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
    const est = await navigator.storage.estimate();
    return {
      usageBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
    };
  } catch {
    return null;
  }
}
