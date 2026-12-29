/* 用户数据备份:导出与合并导入的纯函数(反馈并集、收藏夹按 id 合并)。 */
import type { BackupPayload, Collection, Feedback, UserState } from "../../../data/model/user.ts";
import { LOCAL_STORAGE_KEYS } from "../../../data/user/user-storage.ts";
import { loadUserState, mergeInteractions, mergeSeen } from "../../../data/user/user-state.ts";
import { loadAllSnapshots } from "../../../shared/storage/snapshots.ts";

/** 合并导入:feedback 并集(likes/dislikes/快照各自并集) */
export function mergeFeedbackData(a: Feedback, b: Feedback): Feedback {
  return {
    likes: Array.from(new Set([...a.likes, ...b.likes])),
    dislikes: Array.from(new Set([...a.dislikes, ...b.dislikes])),
    likedSnapshots: { ...a.likedSnapshots, ...b.likedSnapshots },
  };
}

/** 合并导入:collections 按 id 匹配(同 id 的 repos/snapshots 并集,文件独有的新建) */
export function mergeCollectionsData(a: Collection[], b: Collection[]): Collection[] {
  const map = new Map<string, Collection>();
  for (const col of a) map.set(col.id, col);
  for (const col of b) {
    const existing = map.get(col.id);
    if (existing) {
      map.set(col.id, {
        ...existing,
        repos: Array.from(new Set([...existing.repos, ...col.repos])),
        snapshots: { ...existing.snapshots, ...col.snapshots },
      });
    } else {
      map.set(col.id, col);
    }
  }
  return Array.from(map.values());
}

/** 合并导入:seen 按时间取较新值,interactions 按记录时间取较新值。 */
export function mergeUserState(current: UserState, incoming: Partial<UserState>): UserState {
  return {
    seen: mergeSeen(current.seen, incoming.seen ?? {}),
    interactions: mergeInteractions(current.interactions, incoming.interactions ?? {}),
  };
}

/** 导出备份:localStorage 短键 + IndexedDB 快照与增长型用户状态 -> JSON 下载 */
export async function exportBackup(): Promise<void> {
  const keys: Record<string, string> = {};
  for (const k of LOCAL_STORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(k);
      keys[k] = raw ?? "";
    } catch (e) {
    console.warn(`[gittok-storage] 导出读取 ${k} 失败:`, e);
      keys[k] = "";
    }
  }
  const snapshots = await loadAllSnapshots();
  const userState = await loadUserState();
  const payload: BackupPayload = {
    app: "gittok",
    type: "backup",
    version: 2,
    exportedAt: new Date().toISOString(),
    keys,
    snapshots: { liked: snapshots.liked, collections: snapshots.collections },
    userState: {
      seen: userState.seen,
      interactions: userState.interactions,
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
  a.href = url;
  a.download = `gittok-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
