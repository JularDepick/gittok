/**
 * 适配层:位于前端展示与 provider 之间,把 provider 兼容格式转换为前端展示模型。
 * 展示层只依赖本接口。
 */

import type { FeedCard } from "../model/feed.ts";

export interface SiteAdapter {
  getFeed(): Promise<FeedCard[]>;
  getHeadFeed?(): Promise<FeedCard[]>;
  getDetail(repo: string): Promise<string | null>;
  getDetailCardTable(): Promise<string>;
}
