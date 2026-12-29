/**
 * 浏览器存储键统一前缀:所有 localStorage / IndexedDB 数据键均以 gitok: 开头。
 */

export const STORAGE_PREFIX = "gitok:";

export const STORAGE_KEYS = {
  feedback: "gitok:feedback",
  preferences: "gitok:preferences",
  collections: "gitok:collections",
  seen: "gitok:seen",
  interactions: "gitok:interactions",
  following: "gitok:following",
  theme: "gitok:theme",
} as const;

/** 旧版键(含上游 os-feed-* 与 gittok-*)到新键的迁移映射。 */
export const LEGACY_KEY_MAP: Record<string, string> = {
  "gittok-feedback": STORAGE_KEYS.feedback,
  "gittok-preferences": STORAGE_KEYS.preferences,
  "gittok-collections": STORAGE_KEYS.collections,
  "gittok-seen": STORAGE_KEYS.seen,
  "gittok-interactions": STORAGE_KEYS.interactions,
  "gittok-following": STORAGE_KEYS.following,
  "gittok-theme": STORAGE_KEYS.theme,
  "os-feed-feedback": STORAGE_KEYS.feedback,
  "os-feed-preferences": STORAGE_KEYS.preferences,
  "os-feed-collections": STORAGE_KEYS.collections,
  "os-feed-seen": STORAGE_KEYS.seen,
  "os-feed-interactions": STORAGE_KEYS.interactions,
  "os-feed-following": STORAGE_KEYS.following,
};
