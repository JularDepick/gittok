/**
 * 用户数据持久化:
 * - localStorage: 简短配置与索引/指针数据(点赞/点踩 repo 列表、收藏夹元数据、关注列表、偏好)
 * - IndexedDB: 卡片快照与会增长的 seen/interactions 行为数据
 * 所有数据键统一使用 gittok: 前缀。
 */

import { loadSafe, saveDual } from "../../shared/storage/safe-storage.ts";
import { LEGACY_KEY_MAP, STORAGE_KEYS } from "../../shared/storage/keys.ts";
import { saveCollectionSnapshots, saveLikedSnapshots } from "../../shared/storage/snapshots.ts";
import type { ProjectCard } from "../model/project.ts";
import type { Collection, Feedback, Preferences } from "../model/user.ts";

export const FEEDBACK_KEY = STORAGE_KEYS.feedback;
export const PREFERENCES_KEY = STORAGE_KEYS.preferences;
export const COLLECTIONS_KEY = STORAGE_KEYS.collections;
export const SEEN_KEY = STORAGE_KEYS.seen;
export const INTERACTIONS_KEY = STORAGE_KEYS.interactions;
export const FOLLOWING_KEY = STORAGE_KEYS.following;

/** 继续留在 localStorage 的主数据 key。 */
export const LOCAL_STORAGE_KEYS = [
  FEEDBACK_KEY,
  PREFERENCES_KEY,
  COLLECTIONS_KEY,
  FOLLOWING_KEY,
];

export function parseFeedbackRaw(raw: string): {
  likes: string[];
  dislikes: string[];
  likedSnapshots: Record<string, ProjectCard>;
} | null {
  try {
    const parsed = JSON.parse(raw) as Partial<Feedback> | null;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      likes: Array.isArray(parsed.likes) ? parsed.likes.filter((r): r is string => typeof r === "string") : [],
      dislikes: Array.isArray(parsed.dislikes) ? parsed.dislikes.filter((r): r is string => typeof r === "string") : [],
      likedSnapshots:
        parsed.likedSnapshots && typeof parsed.likedSnapshots === "object" ? parsed.likedSnapshots : {},
    };
  } catch {
    return null;
  }
}

export function parseCollectionsRaw(raw: string): Collection[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const out: Collection[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const col = item as Partial<Collection>;
      out.push({
        id: String(col.id ?? ""),
        name: String(col.name ?? ""),
        repos: Array.isArray(col.repos) ? col.repos.filter((r): r is string => typeof r === "string") : [],
        createdAt: String(col.createdAt ?? ""),
        isAuto: Boolean(col.isAuto),
        ...(typeof col.sourceTag === "string" ? { sourceTag: col.sourceTag } : {}),
        ...(col.snapshots && typeof col.snapshots === "object" ? { snapshots: col.snapshots } : {}),
      });
    }
    return out;
  } catch {
    return null;
  }
}

/** 旧键迁移:gitok:* / gittok-* / os-feed-* -> gittok:*,快照转入 IndexedDB。 */
export async function migrateLegacyStorage(): Promise<void> {
  for (const [oldKey, newKey] of Object.entries(LEGACY_KEY_MAP)) {
    try {
      const oldRaw = localStorage.getItem(oldKey);
      if (oldRaw === null) continue;
      const hasNew = localStorage.getItem(newKey) !== null;
      if (!hasNew) {
        if (newKey === FEEDBACK_KEY) {
          const parsed = parseFeedbackRaw(oldRaw);
          if (!parsed) continue;
          if (Object.keys(parsed.likedSnapshots).length > 0) {
            const ok = await saveLikedSnapshots(parsed.likedSnapshots);
            if (!ok) {
              console.warn(`[gittok-storage] 迁移 ${oldKey} 的快照失败,保留旧键`);
              continue;
            }
          }
          saveDual(FEEDBACK_KEY, { likes: parsed.likes, dislikes: parsed.dislikes });
        } else if (newKey === COLLECTIONS_KEY) {
          const parsed = parseCollectionsRaw(oldRaw);
          if (!parsed) continue;
          const snapshots: Record<string, Record<string, ProjectCard>> = {};
          const meta = parsed.map((col) => {
            if (col.snapshots && Object.keys(col.snapshots).length > 0) snapshots[col.id] = col.snapshots;
            const { snapshots: _snapshots, ...rest } = col;
            return rest;
          });
          if (Object.keys(snapshots).length > 0) {
            const ok = await saveCollectionSnapshots(snapshots);
            if (!ok) {
              console.warn(`[gittok-storage] 迁移 ${oldKey} 的快照失败,保留旧键`);
              continue;
            }
          }
          saveDual(COLLECTIONS_KEY, meta);
        } else {
          localStorage.setItem(newKey, oldRaw);
        }
      }
      localStorage.removeItem(oldKey);
    } catch (e) {
      console.warn(`[gittok-storage] 迁移 ${oldKey} -> ${newKey} 失败:`, e);
    }
  }
}

export function loadFeedback(): Feedback {
  const parsed = loadSafe<Partial<Feedback>>(FEEDBACK_KEY, {});
  return {
    likes: Array.isArray(parsed.likes) ? parsed.likes : [],
    dislikes: Array.isArray(parsed.dislikes) ? parsed.dislikes : [],
    likedSnapshots: {},
  };
}

export function saveFeedback(fb: Feedback): void {
  void saveFeedbackAsync(fb);
}

export async function saveFeedbackAsync(fb: Feedback): Promise<void> {
  const meta = { likes: fb.likes, dislikes: fb.dislikes };
  saveDual(FEEDBACK_KEY, meta, meta);
  await saveLikedSnapshots(fb.likedSnapshots ?? {});
}

export function loadPreferences(): Preferences {
  const raw = loadSafe<Preferences & { preferredZone?: string | null }>(PREFERENCES_KEY, {
    tagWeights: {},
    lastUpdateTs: "",
  });
  if (raw.preferredZone !== undefined && raw.preferredCategory === undefined) {
    const { preferredZone, ...rest } = raw;
    return { ...rest, preferredCategory: preferredZone };
  }
  const { preferredZone: _legacy, ...rest } = raw;
  return rest;
}

export function savePreferences(prefs: Preferences): void {
  saveDual(PREFERENCES_KEY, prefs);
}

export function loadCollections(): Collection[] {
  const parsed = loadSafe<unknown>(COLLECTIONS_KEY, []);
  if (!Array.isArray(parsed)) return [];
  const out: Collection[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const col = item as Partial<Collection>;
    out.push({
      id: String(col.id ?? ""),
      name: String(col.name ?? ""),
      repos: Array.isArray(col.repos) ? col.repos.filter((r): r is string => typeof r === "string") : [],
      createdAt: String(col.createdAt ?? ""),
      isAuto: Boolean(col.isAuto),
      ...(typeof col.sourceTag === "string" ? { sourceTag: col.sourceTag } : {}),
    });
  }
  return out;
}

export function saveCollections(cols: Collection[]): void {
  void saveCollectionsAsync(cols);
}

export async function saveCollectionsAsync(cols: Collection[]): Promise<void> {
  const meta = cols.map((col) => ({
    id: col.id,
    name: col.name,
    repos: col.repos,
    createdAt: col.createdAt,
    isAuto: col.isAuto,
    ...(col.sourceTag !== undefined ? { sourceTag: col.sourceTag } : {}),
  }));
  saveDual(
    COLLECTIONS_KEY,
    meta,
    cols.map((c) => ({ id: c.id, name: c.name, repos: c.repos })),
  );
  const snapshots: Record<string, Record<string, ProjectCard>> = {};
  for (const col of cols) snapshots[col.id] = col.snapshots ?? {};
  await saveCollectionSnapshots(snapshots);
}

export function loadFollowing(): string[] {
  const parsed = loadSafe<unknown>(FOLLOWING_KEY, []);
  return Array.isArray(parsed) ? parsed.filter((o): o is string => typeof o === "string") : [];
}

export function saveFollowing(list: string[]): void {
  saveDual(FOLLOWING_KEY, list);
}
