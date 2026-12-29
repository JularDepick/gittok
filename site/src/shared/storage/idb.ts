/**
 * IndexedDB 通用封装:用于存放中大体量数据(卡片快照、项目与详情缓存等)。
 * 数据库、对象仓库与数据键均带 gitok 前缀。
 */

export const GITOK_DB_NAME = "gitok-db";
const GITOK_DB_VERSION = 2;
export const GITOK_STORE_CACHE = "gitok:cache";
export const GITOK_STORE_DATA = "gitok:data";
export const GITOK_STORE_USER = "gitok:user";

const DB_READ_TIMEOUT_MS = 1500;
const DB_WRITE_TIMEOUT_MS = 5000;

let dbPromise: Promise<IDBDatabase | null> | null = null;

export function openGitokDb(): Promise<IDBDatabase | null> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(GITOK_DB_NAME, GITOK_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const store of [GITOK_STORE_CACHE, GITOK_STORE_DATA, GITOK_STORE_USER]) {
          if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    });
  }
  return dbPromise;
}

export async function idbGet<T>(storeName: string, key: string, timeoutMs: number = DB_READ_TIMEOUT_MS): Promise<T | undefined> {
  try {
    const db = await openGitokDb();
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
    const db = await openGitokDb();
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
    const db = await openGitokDb();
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
