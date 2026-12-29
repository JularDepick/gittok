/**
 * IndexedDB 通用封装:用于存放中大体量数据(卡片快照、项目与详情缓存等)。
 * 数据库、对象仓库与数据键均带 gittok 前缀;首次打开时迁移旧 gitok 数据。
 */

export const GITTOK_DB_NAME = "gittok-db";
const GITTOK_DB_VERSION = 2;
export const GITTOK_STORE_CACHE = "gittok:cache";
export const GITTOK_STORE_DATA = "gittok:data";
export const GITTOK_STORE_USER = "gittok:user";

const LEGACY_DB_NAME = "gitok-db";
const LEGACY_PREFIX = "gitok:";
const CURRENT_PREFIX = "gittok:";
const LEGACY_STORES = [
  ["gitok:cache", GITTOK_STORE_CACHE],
  ["gitok:data", GITTOK_STORE_DATA],
  ["gitok:user", GITTOK_STORE_USER],
] as const;
const LEGACY_IDB_MIGRATION_KEY = "gittok:legacy-idb-migrated";

const DB_READ_TIMEOUT_MS = 1500;
const DB_WRITE_TIMEOUT_MS = 5000;

let dbPromise: Promise<IDBDatabase | null> | null = null;

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function openDatabase(name: string, version?: number, stores?: readonly string[]): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const req = version === undefined ? indexedDB.open(name) : indexedDB.open(name, version);
    req.onupgradeneeded = () => {
      if (!stores) return;
      const db = req.result;
      for (const store of stores) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

async function readFromDb<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  const tx = db.transaction(storeName, "readonly");
  return (await requestResult(tx.objectStore(storeName).get(key))) as T | undefined;
}

async function writeToDb(db: IDBDatabase, storeName: string, key: string, value: unknown): Promise<void> {
  const tx = db.transaction(storeName, "readwrite");
  tx.objectStore(storeName).put(value, key);
  await transactionDone(tx);
}

async function readStore(db: IDBDatabase, storeName: string): Promise<Array<[IDBValidKey, unknown]>> {
  const tx = db.transaction(storeName, "readonly");
  const store = tx.objectStore(storeName);
  const [keys, values] = await Promise.all([requestResult(store.getAllKeys()), requestResult(store.getAll())]);
  return keys.map((key, index) => [key, values[index]]);
}

async function writeMigratedStore(
  db: IDBDatabase,
  storeName: string,
  entries: readonly [IDBValidKey, unknown][],
): Promise<void> {
  const tx = db.transaction(storeName, "readwrite");
  const store = tx.objectStore(storeName);
  for (const [oldKey, value] of entries) {
    const key = typeof oldKey === "string" && oldKey.startsWith(LEGACY_PREFIX)
      ? `${CURRENT_PREFIX}${oldKey.slice(LEGACY_PREFIX.length)}`
      : oldKey;
    store.put(value, key);
  }
  await transactionDone(tx);
}

async function migrateLegacyIdb(db: IDBDatabase): Promise<void> {
  try {
    if (await readFromDb<boolean>(db, GITTOK_STORE_USER, LEGACY_IDB_MIGRATION_KEY)) return;
    const legacy = await openDatabase(LEGACY_DB_NAME);
    if (legacy) {
      try {
        for (const [legacyStore, currentStore] of LEGACY_STORES) {
          if (!legacy.objectStoreNames.contains(legacyStore)) continue;
          const entries = await readStore(legacy, legacyStore);
          if (entries.length > 0) await writeMigratedStore(db, currentStore, entries);
        }
      } finally {
        legacy.close();
      }
      await deleteDatabase(LEGACY_DB_NAME);
    }
    await writeToDb(db, GITTOK_STORE_USER, LEGACY_IDB_MIGRATION_KEY, true);
  } catch (e) {
    console.warn("[gittok-storage] 迁移旧 IndexedDB 数据失败:", e);
  }
}

export function openGittokDb(): Promise<IDBDatabase | null> {
  if (!dbPromise) {
    dbPromise = openDatabase(GITTOK_DB_NAME, GITTOK_DB_VERSION, [
      GITTOK_STORE_CACHE,
      GITTOK_STORE_DATA,
      GITTOK_STORE_USER,
    ]).then(async (db) => {
      if (!db) return null;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      await migrateLegacyIdb(db);
      return db;
    });
  }
  return dbPromise;
}

export async function idbGet<T>(storeName: string, key: string, timeoutMs: number = DB_READ_TIMEOUT_MS): Promise<T | undefined> {
  try {
    const db = await openGittokDb();
    if (!db) return undefined;
    return await new Promise<T | undefined>((resolve) => {
      let done = false;
      let timer: ReturnType<typeof setTimeout>;
      const finish = (value: T | undefined) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(value);
      };
      timer = setTimeout(() => finish(undefined), timeoutMs);
      const tx = db.transaction(storeName, "readonly");
      tx.onabort = () => finish(undefined);
      tx.onerror = () => finish(undefined);
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => finish(req.result as T | undefined);
      req.onerror = () => finish(undefined);
    });
  } catch {
    return undefined;
  }
}

export async function idbPut(
  storeName: string,
  key: string,
  value: unknown,
  timeoutMs: number = DB_WRITE_TIMEOUT_MS,
): Promise<boolean> {
  try {
    const db = await openGittokDb();
    if (!db) return false;
    return await new Promise<boolean>((resolve) => {
      let done = false;
      let timer: ReturnType<typeof setTimeout>;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(ok);
      };
      timer = setTimeout(() => finish(false), timeoutMs);
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(value, key);
      tx.oncomplete = () => finish(true);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
    });
  } catch {
    return false;
  }
}

export async function idbPutMany(
  storeName: string,
  entries: readonly [string, unknown][],
  timeoutMs: number = DB_WRITE_TIMEOUT_MS,
): Promise<boolean> {
  try {
    const db = await openGittokDb();
    if (!db) return false;
    return await new Promise<boolean>((resolve) => {
      let done = false;
      let timer: ReturnType<typeof setTimeout>;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(ok);
      };
      timer = setTimeout(() => finish(false), timeoutMs);
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      for (const [key, value] of entries) store.put(value, key);
      tx.oncomplete = () => finish(true);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
    });
  } catch {
    return false;
  }
}
