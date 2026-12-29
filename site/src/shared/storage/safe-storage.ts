/**
 * localStorage 安全封装:仅用于简短数据与索引/指针数据。
 * 1. loadSafe -- JSON 损坏时留现场到 gittok:corrupt:<key>,尝试 :bak 轻量备份恢复,否则 fallback。
 * 2. saveDual -- 主 key 成功后双写 :bak 轻量备份;QuotaExceeded 时删 bak 重试主 key。
 * 3. 所有异常都 console.warn(禁止空 catch)。
 */

const BAK_SUFFIX = ":bak";
const CORRUPT_PREFIX = "gittok:corrupt:";

export function bakKey(key: string): string {
  return `${key}${BAK_SUFFIX}`;
}

export function corruptKey(key: string): string {
  return `${CORRUPT_PREFIX}${key}`;
}

function isQuotaExceeded(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    ((e as { name?: string }).name === "QuotaExceededError" ||
      (e as { name?: string }).name === "NS_ERROR_DOM_QUOTA_REACHED")
  );
}

/** 安全读取:损坏链路为留现场 -> bak 恢复 -> fallback。 */
export function loadSafe<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch (e) {
    console.warn(`[gittok-storage] 读取 ${key} 失败:`, e);
    return fallback;
  }
  if (raw === null || raw === "") return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch (e) {
    try {
      localStorage.setItem(corruptKey(key), raw);
    } catch (e2) {
      console.warn(`[gittok-storage] 备份损坏现场 ${corruptKey(key)} 失败:`, e2);
    }
    console.warn(`[gittok-storage] ${key} JSON 损坏,现场已留到 ${corruptKey(key)},尝试 bak 恢复:`, e);
    try {
      const bak = localStorage.getItem(bakKey(key));
      if (bak) return JSON.parse(bak) as T;
    } catch (e3) {
      console.warn(`[gittok-storage] ${bakKey(key)} 也损坏:`, e3);
    }
    return fallback;
  }
}

/** 安全双写:主 key 成功 -> 写 bak 轻量备份;QuotaExceeded -> 删 bak 重试主 key。 */
export function saveDual(key: string, data: unknown, backupData?: unknown): void {
  const main = JSON.stringify(data);
  const backup = JSON.stringify(backupData !== undefined ? backupData : data);
  try {
    localStorage.setItem(key, main);
  } catch (e) {
    if (isQuotaExceeded(e)) {
      try {
        localStorage.removeItem(bakKey(key));
      } catch (e2) {
        console.warn(`[gittok-storage] 删除 ${bakKey(key)} 失败:`, e2);
      }
      try {
        localStorage.setItem(key, main);
      } catch (e3) {
        console.warn(`[gittok-storage] ${key} 写入失败(删除 bak 后仍溢出):`, e3);
        return;
      }
    } else {
      console.warn(`[gittok-storage] ${key} 写入失败:`, e);
      return;
    }
  }
  try {
    localStorage.setItem(bakKey(key), backup);
  } catch (e) {
    console.warn(`[gittok-storage] ${bakKey(key)} 写入失败:`, e);
  }
}
