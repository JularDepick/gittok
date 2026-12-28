/**
 * 用户数据持久化:localStorage 键名与读写封装。
 * 模块加载即执行旧前缀 key 迁移(在任何 load 之前)。
 */

import { loadSafe, saveDual, migrateLegacyKeys } from "../../shared/storage/safe-storage.ts";
import type { Collection, Feedback, InteractionRecord, Preferences } from "../model/user.ts";

export const FEEDBACK_KEY = "gittok-feedback";
export const PREFERENCES_KEY = "gittok-preferences";
export const COLLECTIONS_KEY = "gittok-collections";
export const SEEN_KEY = "gittok-seen";
export const INTERACTIONS_KEY = "gittok-interactions";
export const FOLLOWING_KEY = "gittok-following";
/** 6 个主数据 key(导出/完全恢复的白名单;导入备份也用它) */
export const ALL_STORAGE_KEYS = [
  FEEDBACK_KEY,
  PREFERENCES_KEY,
  COLLECTIONS_KEY,
  SEEN_KEY,
  INTERACTIONS_KEY,
  FOLLOWING_KEY,
];

/* 一次性迁移:旧前缀 key -> 新前缀(模块顶层,任何 load 之前) */
migrateLegacyKeys();

export function loadFeedback(): Feedback {
  const parsed = loadSafe<Partial<Feedback>>(FEEDBACK_KEY, {});
  return {
    likes: parsed.likes ?? [],
    dislikes: parsed.dislikes ?? [],
    likedSnapshots: parsed.likedSnapshots ?? {},
  };
}

export function saveFeedback(fb: Feedback): void {
  /* bak 轻量版:只存列表不存快照(~10KB 内);恢复后快照由迁移逻辑用当天数据重补 */
  saveDual(FEEDBACK_KEY, fb, { likes: fb.likes, dislikes: fb.dislikes });
}

export function loadPreferences(): Preferences {
  return loadSafe<Preferences>(PREFERENCES_KEY, { tagWeights: {}, lastUpdateTs: "" });
}

export function savePreferences(prefs: Preferences): void {
  saveDual(PREFERENCES_KEY, prefs);
}

export function loadCollections(): Collection[] {
  return loadSafe<Collection[]>(COLLECTIONS_KEY, []);
}

export function saveCollections(cols: Collection[]): void {
  saveDual(
    COLLECTIONS_KEY,
    cols,
    cols.map((c) => ({ id: c.id, name: c.name, repos: c.repos })),
  );
}

export function loadFollowing(): string[] {
  const parsed = loadSafe<unknown>(FOLLOWING_KEY, []);
  if (Array.isArray(parsed)) return parsed.filter((o): o is string => typeof o === "string");
  return [];
}

export function saveFollowing(list: string[]): void {
  saveDual(FOLLOWING_KEY, list);
}

export function loadSeen(): Record<string, number> {
  return loadSafe<Record<string, number>>(SEEN_KEY, {});
}

export function saveSeen(s: Record<string, number>): void {
  saveDual(SEEN_KEY, s);
}

export function loadInteractions(): Record<string, InteractionRecord> {
  return loadSafe<Record<string, InteractionRecord>>(INTERACTIONS_KEY, {});
}

export function saveInteractions(ints: Record<string, InteractionRecord>): void {
  saveDual(INTERACTIONS_KEY, ints);
}
