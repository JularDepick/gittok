/**
 * 用户数据模型:收藏夹、反馈、偏好、互动记录与备份文件结构。
 */

import type { ProjectCard } from "./project.ts";

/** 收藏夹 */
export interface Collection {
  id: string;
  name: string;
  repos: string[];
  createdAt: string;
  isAuto: boolean;
  sourceTag?: string;
  /** 卡片快照(repo → 卡片本体)。收藏时留存,避免数据每日更新后匹配不到 */
  snapshots?: Record<string, ProjectCard>;
}

export interface Feedback {
  likes: string[];
  dislikes: string[];
  /** 喜欢过的卡片快照(repo → 卡片本体)。点赞时留存,列表展示不依赖当天数据 */
  likedSnapshots?: Record<string, ProjectCard>;
}

export interface Preferences {
  tagWeights: Record<string, number>;
  lastUpdateTs: string;
  /** 显式偏好(个性化 v2.2 L3):首屏三选一/设置页选择;null=跳过/未设置。驱动推荐配额 */
  preferredCategory?: string | null;
}

export type InteractionType = "like" | "dislike" | "bookmark";

export interface InteractionRecord {
  type: InteractionType;
  ts: number;
}

/** 会随使用增长的用户行为数据。 */
export interface UserState {
  seen: Record<string, number>;
  interactions: Record<string, InteractionRecord>;
}

/** 喜欢/收藏快照总条数上限(~1KB/张,1MB 内安全;超出后新操作只记 repo 名) */
export const SNAPSHOT_CAP = 1000;

/** 备份文件结构(导出/导入共用;keys 存 localStorage 原始字符串) */
export interface BackupSnapshots {
  liked?: Record<string, ProjectCard>;
  collections?: Record<string, Record<string, ProjectCard>>;
}

export interface BackupPayload {
  app: string;
  type: string;
  version: number;
  exportedAt?: string;
  keys: Record<string, string>;
  snapshots?: BackupSnapshots;
  userState?: Partial<UserState>;
}
