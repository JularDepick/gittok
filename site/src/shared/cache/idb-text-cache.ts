/**
 * 项目与详情文本的同日缓存(IndexedDB)。
 * 数据键统一加 gittok: 前缀,缓存属于中大体量数据。
 */

import { GITTOK_STORE_CACHE, idbGet, idbPut } from "../storage/idb.ts";

const CACHE_KEY_PREFIX = "gittok:";
const DB_READ_TIMEOUT_MS = 1200;

function cacheKey(key: string): string {
  return `${CACHE_KEY_PREFIX}${key}`;
}

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

/** 当日缓存的原始文本;无缓存/非当日/IDB 不可用 -> null。 */
export async function loadCachedText(key: string): Promise<string | null> {
  const row = await idbGet<{ date?: string; text?: string }>(
    GITTOK_STORE_CACHE,
    cacheKey(key),
    DB_READ_TIMEOUT_MS,
  );
  return row && row.date === todayStamp() && typeof row.text === "string" ? row.text : null;
}

/** 存当日缓存;失败静默(缓存缺失只影响下次刷新速度,不影响功能)。 */
export async function saveCachedText(key: string, text: string): Promise<void> {
  await idbPut(GITTOK_STORE_CACHE, cacheKey(key), { date: todayStamp(), text });
}
