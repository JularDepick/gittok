/* 数据备份/恢复:选择文件、校验备份标识、合并或完全恢复用户数据。 */
import { useCallback, useState, type ChangeEvent } from "react";
import type { BackupPayload, Collection, Feedback } from "../../../data/model/user.ts";
import {
  ALL_STORAGE_KEYS,
  COLLECTIONS_KEY,
  FEEDBACK_KEY,
  FOLLOWING_KEY,
  saveCollections,
  saveFeedback,
  saveFollowing,
} from "../../../data/user/user-storage.ts";
import { exportBackup, mergeCollectionsData, mergeFeedbackData } from "../model/backup.ts";

export interface UserBackupInput {
  feedback: Feedback;
  collections: Collection[];
  following: string[];
}

export function useUserBackup({ feedback, collections, following }: UserBackupInput) {
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);

  /** 选择备份文件 → 解析校验(app/type)→ 弹导入方式选择 */
  const handleImportFile = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; /* 允许重复选择同一文件 */
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? "")) as BackupPayload;
        if (!parsed || typeof parsed !== "object" || parsed.app !== "gittok" || parsed.type !== "backup") {
          alert("不是有效的 GitTok 备份文件（app/type 标识校验失败）");
          return;
        }
        setPendingImport(parsed);
      } catch {
        alert("备份文件解析失败：不是有效的 JSON");
      }
    };
    reader.onerror = () => {
      alert("备份文件读取失败");
    };
    reader.readAsText(file);
  }, []);

  /** 执行导入:merge=合并(只并集三个用户数据 key,行为数据忽略)|restore=完全恢复(先备份当前再覆盖) */
  const applyImport = useCallback(
    (mode: "merge" | "restore") => {
      if (!pendingImport) return;
      const fileKeys = pendingImport.keys ?? {};
      if (mode === "restore") {
        /* ① 先把当前 6 个主 key 原文导出到 gittok-backup-<ts>(防误操作) */
        const current: Record<string, string> = {};
        for (const k of ALL_STORAGE_KEYS) {
          try {
            const raw = localStorage.getItem(k);
            if (raw !== null) current[k] = raw;
          } catch (e) {
            console.warn(`[gittok-storage] 恢复前导出 ${k} 失败:`, e);
          }
        }
        const ts = new Date().toISOString().replace(/[:.]/g, "-");
        try {
          localStorage.setItem(`gittok-backup-${ts}`, JSON.stringify(current));
        } catch (e) {
          console.warn("[gittok-storage] 导入前备份（gittok-backup）失败:", e);
        }
        /* ② 用文件内容覆盖(白名单主 key;文件缺的 key 不动) */
        for (const k of ALL_STORAGE_KEYS) {
          if (typeof fileKeys[k] === "string") {
            try {
              localStorage.setItem(k, fileKeys[k]);
            } catch (e) {
              console.warn(`[gittok-storage] 完全恢复写 ${k} 失败:`, e);
            }
          }
        }
        window.location.reload();
        return;
      }
      /* 合并导入:只并集 feedback/collections/following;preferences/seen/interactions 忽略(行为数据,合并无意义) */
      try {
        const fileFb = JSON.parse(fileKeys[FEEDBACK_KEY] ?? "null") as Feedback | null;
        if (
          fileFb &&
          typeof fileFb === "object" &&
          Array.isArray(fileFb.likes) &&
          Array.isArray(fileFb.dislikes)
        ) {
          saveFeedback(
            mergeFeedbackData(
              {
                likes: feedback.likes,
                dislikes: feedback.dislikes,
                likedSnapshots: feedback.likedSnapshots ?? {},
              },
              { likes: fileFb.likes, dislikes: fileFb.dislikes, likedSnapshots: fileFb.likedSnapshots ?? {} },
            ),
          );
        } else {
          console.warn("[gittok-storage] 合并导入：feedback 文件数据无效，跳过");
        }
      } catch (e) {
        console.warn("[gittok-storage] 合并导入 feedback 失败:", e);
      }
      try {
        const fileCols = JSON.parse(fileKeys[COLLECTIONS_KEY] ?? "null") as Collection[] | null;
        if (Array.isArray(fileCols)) {
          saveCollections(mergeCollectionsData(collections, fileCols));
        } else {
          console.warn("[gittok-storage] 合并导入：collections 文件数据无效，跳过");
        }
      } catch (e) {
        console.warn("[gittok-storage] 合并导入 collections 失败:", e);
      }
      try {
        const fileFollowing = JSON.parse(fileKeys[FOLLOWING_KEY] ?? "null") as unknown;
        if (Array.isArray(fileFollowing)) {
          const merged = Array.from(
            new Set([...following, ...fileFollowing.filter((o): o is string => typeof o === "string")]),
          );
          saveFollowing(merged);
        } else {
          console.warn("[gittok-storage] 合并导入：following 文件数据无效，跳过");
        }
      } catch (e) {
        console.warn("[gittok-storage] 合并导入 following 失败:", e);
      }
      window.location.reload();
    },
    [pendingImport, feedback, collections, following],
  );

  const cancelImport = useCallback(() => setPendingImport(null), []);

  return { pendingImport, exportBackup, handleImportFile, applyImport, cancelImport };
}

export type UserBackup = ReturnType<typeof useUserBackup>;
