/**
 * 浏览器存储键统一前缀:所有 localStorage / IndexedDB 数据键均以 gittok: 开头。
 */

export const STORAGE_PREFIX = "gittok:";

export const STORAGE_KEYS = {
  feedback: "gittok:feedback",
  preferences: "gittok:preferences",
  collections: "gittok:collections",
  seen: "gittok:seen",
  interactions: "gittok:interactions",
  following: "gittok:following",
  theme: "gittok:theme",
} as const;

/** 旧版键(含改名前的 gitok:*、上游 gittok-* 与 os-feed-*)到新键的迁移映射。 */
export const LEGACY_KEY_MAP: Record<string, string> = {
  "gitok:feedback": STORAGE_KEYS.feedback,
  "gitok:preferences": STORAGE_KEYS.preferences,
  "gitok:collections": STORAGE_KEYS.collections,
  "gitok:seen": STORAGE_KEYS.seen,
  "gitok:interactions": STORAGE_KEYS.interactions,
  "gitok:following": STORAGE_KEYS.following,
  "gitok:theme": STORAGE_KEYS.theme,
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
