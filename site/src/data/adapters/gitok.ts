/**
 * gitok 格式适配器:gitok 格式是本站默认的 provider 兼容格式,也是当前唯一支持的格式。
 * 将 gitok 格式数据归一化为前端展示模型,保留上游全部字段并补齐基础字段缺省值。
 */

import type { FeedCard } from "../model/feed.ts";
import type { Provider } from "../providers/types.ts";
import type { SiteAdapter } from "./types.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 单卡归一化:保留 gitok 格式全部字段,补齐基础字段缺省值。 */
export function normalizeFeedCard(raw: unknown): FeedCard | null {
  if (!isRecord(raw)) return null;
  const repo = typeof raw.repo === "string" ? raw.repo : "";
  if (!repo) return null;
  const [owner = "", name = ""] = repo.split("/");
  return {
    ...(raw as unknown as FeedCard),
    repo,
    owner: typeof raw.owner === "string" ? raw.owner : owner,
    name: typeof raw.name === "string" ? raw.name : name,
    desc: typeof raw.desc === "string" ? raw.desc : "",
    summaryCn: typeof raw.summaryCn === "string" ? raw.summaryCn : "",
    reasonCn: typeof raw.reasonCn === "string" ? raw.reasonCn : "",
    detailCn: typeof raw.detailCn === "string" ? raw.detailCn : "",
    stars: typeof raw.stars === "number" ? raw.stars : 0,
    starGrowth: typeof raw.starGrowth === "number" ? raw.starGrowth : 0,
    language: typeof raw.language === "string" ? raw.language : "",
    topics: Array.isArray(raw.topics) ? (raw.topics as string[]) : [],
    aiDims: Array.isArray(raw.aiDims) ? (raw.aiDims as string[]) : [],
    tags: Array.isArray(raw.tags) ? (raw.tags as FeedCard["tags"]) : [],
    aiScore: typeof raw.aiScore === "number" ? raw.aiScore : 0,
    source: raw.source === "bigbro" || raw.source === "search" ? raw.source : "trending",
    url: typeof raw.url === "string" ? raw.url : `https://github.com/${repo}`,
    ts: typeof raw.ts === "string" ? raw.ts : "",
    category: raw.category === "fun" || raw.category === "tool" || raw.category === "learning" ? raw.category : "ai",
  };
}

export function normalizeFeed(raw: unknown): FeedCard[] {
  if (!Array.isArray(raw)) return [];
  const out: FeedCard[] = [];
  for (const item of raw) {
    const card = normalizeFeedCard(item);
    if (card) out.push(card);
  }
  return out;
}

/** 详情分片归一化为 {"detailCn": string|null} 文本。 */
function normalizeDetailShard(text: string): string | null {
  try {
    const parsed = JSON.parse(text) as { detailCn?: unknown };
    const detailCn = typeof parsed.detailCn === "string" && parsed.detailCn.length > 0 ? parsed.detailCn : null;
    return JSON.stringify({ detailCn });
  } catch {
    return null;
  }
}

/** 详情表归一化为 repo -> detailCn 的 JSON 文本。 */
function normalizeDetailTable(text: string): string {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!isRecord(parsed)) return "{}";
    const out: Record<string, string> = {};
    for (const [repo, value] of Object.entries(parsed)) {
      if (typeof value === "string") out[repo] = value;
    }
    return JSON.stringify(out);
  } catch {
    return "{}";
  }
}

export function createGitokAdapter(provider: Provider): SiteAdapter {
  return {
    async getFeed() {
      return normalizeFeed(await provider.getFeed());
    },
    async getHeadFeed() {
      if (!provider.getHeadFeed) return [];
      try {
        return normalizeFeed(await provider.getHeadFeed());
      } catch {
        return [];
      }
    },
    async getDetail(repo: string) {
      const text = await provider.getDetail(repo);
      if (text === null) return null;
      return normalizeDetailShard(text);
    },
    async getDetailCardTable() {
      return normalizeDetailTable(await provider.getDetailCardTable());
    },
  };
}
