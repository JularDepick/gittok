/* 数据备份/恢复:选择文件、校验备份标识、合并或完全恢复用户数据。 */
import { useCallback, useState, type ChangeEvent } from "react";
import type { BackupPayload, Collection, Feedback } from "../../../data/model/user.ts";
import {
  COLLECTIONS_KEY,
  FEEDBACK_KEY,
  FOLLOWING_KEY,
  INTERACTIONS_KEY,
  LOCAL_STORAGE_KEYS,
  PREFERENCES_KEY,
  SEEN_KEY,
  parseCollectionsRaw,
  parseFeedbackRaw,
  saveCollectionsAsync,
  saveFeedbackAsync,
  saveFollowing,
} from "../../../data/user/user-storage.ts";
import {
  loadUserState,
  normalizeInteractions,
  normalizeSeen,
  saveInteractionsAsync,
  saveSeenAsync,
} from "../../../data/user/user-state.ts";
import { GITTOK_STORE_DATA, idbPut } from "../../../shared/storage/idb.ts";
import { loadAllSnapshots } from "../../../shared/storage/snapshots.ts";
import { exportBackup, mergeCollectionsData, mergeFeedbackData, mergeUserState } from "../model/backup.ts";

export interface UserBackupInput {
  feedback: Feedback;
  collections: Collection[];
  following: string[];
}

const LEGACY_FILE_KEY_ALIASES: Record<string, string[]> = {
  [FEEDBACK_KEY]: ["gitok:feedback", "gittok-feedback", "os-feed-feedback"],
  [PREFERENCES_KEY]: ["gitok:preferences", "gittok-preferences", "os-feed-preferences"],
  [COLLECTIONS_KEY]: ["gitok:collections", "gittok-collections", "os-feed-collections"],
  [SEEN_KEY]: ["gitok:seen", "gittok-seen", "os-feed-seen"],
  [INTERACTIONS_KEY]: ["gitok:interactions", "gittok-interactions", "os-feed-interactions"],
  [FOLLOWING_KEY]: ["gitok:following", "gittok-following", "os-feed-following"],
};

function readFileKey(keys: Record<string, string>, key: string): string | undefined {
  const candidates = [key, ...(LEGACY_FILE_KEY_ALIASES[key] ?? [])];
  for (const candidate of candidates) {
    const raw = keys[candidate];
    if (typeof raw === "string" && raw !== "") return raw;
  }
  return undefined;
}

function readFileJson(keys: Record<string, string>, key: string): unknown | undefined {
  const raw = readFileKey(keys, key);
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

function fileUserState(payload: BackupPayload, fileKeys: Record<string, string>): { seen?: unknown; interactions?: unknown } {
  return {
    seen: payload.userState?.seen ?? readFileJson(fileKeys, SEEN_KEY),
    interactions: payload.userState?.interactions ?? readFileJson(fileKeys, INTERACTIONS_KEY),
  };
}

export function useUserBackup({ feedback, collections, following }: UserBackupInput) {
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);

  /** 选择备份文件 -> 解析校验(app/type)-> 弹导入方式选择 */
  const handleImportFile = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; /* 允许重复选择同一文件 */
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? "")) as BackupPayload;
        if (!parsed || typeof parsed !== "object" || (parsed.app !== "gitok" && parsed.app !== "gittok") || parsed.type !== "backup") {
          alert("不是有效的 Gittok 备份文件(app/type 标识校验失败)");
          return;
        }
        setPendingImport(parsed);
      } catch {
        alert("备份文件解析失败:不是有效的 JSON");
      }
    };
    reader.onerror = () => {
      alert("备份文件读取失败");
    };
    reader.readAsText(file);
  }, []);

  /** 执行导入:merge=合并用户数据与行为记录|restore=完全恢复(先备份当前再覆盖) */
  const applyImport = useCallback(
    async (mode: "merge" | "restore") => {
      if (!pendingImport) return;
      const fileKeys = pendingImport.keys ?? {};
      const fileSnapshots = pendingImport.snapshots ?? {};
      const rawFeedback = readFileKey(fileKeys, FEEDBACK_KEY);
      const rawCollections = readFileKey(fileKeys, COLLECTIONS_KEY);
      const fileState = fileUserState(pendingImport, fileKeys);

      if (mode === "restore") {
        /* 先把当前短键、IndexedDB 快照与用户状态备份到 IndexedDB(不占用 localStorage) */
        const currentKeys: Record<string, string> = {};
        for (const k of LOCAL_STORAGE_KEYS) {
          try {
            const raw = localStorage.getItem(k);
            if (raw !== null) currentKeys[k] = raw;
          } catch (e) {
            console.warn(`[gittok-storage] 恢复前导出 ${k} 失败:`, e);
          }
        }
        const currentSnapshots = await loadAllSnapshots();
        const currentUserState = await loadUserState();
        const ts = new Date().toISOString().replace(/[:.]/g, "-");
        await idbPut(GITTOK_STORE_DATA, `gittok:backup:${ts}`, {
          keys: currentKeys,
          snapshots: currentSnapshots,
          userState: currentUserState,
        });

        /* 用文件内容覆盖短键(白名单;文件缺的 key 不动) */
        for (const k of LOCAL_STORAGE_KEYS) {
          if (k === FEEDBACK_KEY || k === COLLECTIONS_KEY) continue;
          const raw = readFileKey(fileKeys, k);
          if (raw !== undefined) {
            try {
              localStorage.setItem(k, raw);
            } catch (e) {
              console.warn(`[gittok-storage] 完全恢复写 ${k} 失败:`, e);
            }
          }
        }

        if (fileState.seen !== undefined) await saveSeenAsync(normalizeSeen(fileState.seen));
        if (fileState.interactions !== undefined) {
          await saveInteractionsAsync(normalizeInteractions(fileState.interactions));
        }
        if (rawFeedback) {
          const parsed = parseFeedbackRaw(rawFeedback);
          if (parsed) {
            await saveFeedbackAsync({
              likes: parsed.likes,
              dislikes: parsed.dislikes,
              likedSnapshots: fileSnapshots.liked ?? parsed.likedSnapshots,
            });
          }
        }
        if (rawCollections) {
          const parsed = parseCollectionsRaw(rawCollections);
          if (parsed) {
            await saveCollectionsAsync(
              parsed.map((col) => ({
                ...col,
                snapshots: fileSnapshots.collections?.[col.id] ?? col.snapshots ?? {},
              })),
            );
          }
        }
        window.location.reload();
        return;
      }

      /* 合并导入:feedback/collections/following/seen/interactions;preferences 忽略 */
      try {
        if (rawFeedback) {
          const parsed = parseFeedbackRaw(rawFeedback);
          if (parsed) {
            const fileFb: Feedback = {
              likes: parsed.likes,
              dislikes: parsed.dislikes,
              likedSnapshots: fileSnapshots.liked ?? parsed.likedSnapshots,
            };
            await saveFeedbackAsync(
              mergeFeedbackData(
                {
                  likes: feedback.likes,
                  dislikes: feedback.dislikes,
                  likedSnapshots: feedback.likedSnapshots ?? {},
                },
                fileFb,
              ),
            );
          } else {
            console.warn("[gittok-storage] 合并导入:feedback 文件数据无效,跳过");
          }
        }
      } catch (e) {
        console.warn("[gittok-storage] 合并导入 feedback 失败:", e);
      }
      try {
        if (rawCollections) {
          const parsed = parseCollectionsRaw(rawCollections);
          if (parsed) {
            const withSnapshots = parsed.map((col) => ({
              ...col,
              snapshots: fileSnapshots.collections?.[col.id] ?? col.snapshots ?? {},
            }));
            await saveCollectionsAsync(mergeCollectionsData(collections, withSnapshots));
          } else {
            console.warn("[gittok-storage] 合并导入:collections 文件数据无效,跳过");
          }
        }
      } catch (e) {
        console.warn("[gittok-storage] 合并导入 collections 失败:", e);
      }
      try {
        const rawFollowing = readFileKey(fileKeys, FOLLOWING_KEY);
        if (rawFollowing) {
          const fileFollowing = JSON.parse(rawFollowing) as unknown;
          if (Array.isArray(fileFollowing)) {
            const merged = Array.from(
              new Set([...following, ...fileFollowing.filter((o): o is string => typeof o === "string")]),
            );
            saveFollowing(merged);
          } else {
            console.warn("[gittok-storage] 合并导入:following 文件数据无效,跳过");
          }
        }
      } catch (e) {
        console.warn("[gittok-storage] 合并导入 following 失败:", e);
      }
      try {
        if (fileState.seen !== undefined || fileState.interactions !== undefined) {
          const current = await loadUserState();
          const merged = mergeUserState(current, {
            seen: normalizeSeen(fileState.seen),
            interactions: normalizeInteractions(fileState.interactions),
          });
          await saveSeenAsync(merged.seen);
          await saveInteractionsAsync(merged.interactions);
        }
      } catch (e) {
        console.warn("[gittok-storage] 合并导入用户状态失败:", e);
      }
      window.location.reload();
    },
    [pendingImport, feedback, collections, following],
  );

  const cancelImport = useCallback(() => setPendingImport(null), []);

  return { pendingImport, exportBackup, handleImportFile, applyImport, cancelImport };
}

export type UserBackup = ReturnType<typeof useUserBackup>;
