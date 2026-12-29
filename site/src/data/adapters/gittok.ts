/**
 * gittok 格式适配器:gittok 格式是本站默认的 provider 兼容格式,也是当前唯一支持的格式。
 * 将 gittok 格式数据归一化为前端展示模型,保留上游全部字段并补齐基础字段缺省值。
 */

import type { ProjectCard } from "../model/project.ts";
import type { CategoryIndex, ProjectIndex } from "../model/project-data.ts";
import type { Provider } from "../providers/types.ts";
import type { SiteAdapter } from "./types.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 单卡归一化:保留 gittok 格式全部字段,补齐基础字段缺省值。 */
export function normalizeProjectCard(raw: unknown): ProjectCard | null {
  if (!isRecord(raw)) return null;
  const repo = typeof raw.repo === "string" ? raw.repo : "";
  if (!repo) return null;
  const [owner = "", name = ""] = repo.split("/");
  const { zone: rawZone, bigbros: _bigbros, ...rest } = raw;
  const categoryLabel =
    typeof raw.categoryLabel === "string" && raw.categoryLabel
      ? raw.categoryLabel
      : typeof rawZone === "string" && rawZone
        ? rawZone
        : undefined;
  const category =
    raw.category === "fun" || raw.category === "tool" || raw.category === "learning" || raw.category === "ai"
      ? raw.category
      : categoryLabel === "创意"
        ? "fun"
        : categoryLabel === "工具"
          ? "tool"
          : categoryLabel === "资源"
            ? "learning"
            : "ai";
  const sourceRaw = typeof raw.source === "string" ? raw.source : "";
  const source =
    sourceRaw === "bigbro" || sourceRaw === "curated"
      ? "curated"
      : sourceRaw === "search" || sourceRaw === "tier"
        ? sourceRaw
        : "trending";
  return {
    ...(rest as unknown as ProjectCard),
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
    tags: Array.isArray(raw.tags) ? (raw.tags as ProjectCard["tags"]) : [],
    aiScore: typeof raw.aiScore === "number" ? raw.aiScore : 0,
    source,
    url: typeof raw.url === "string" ? raw.url : `https://github.com/${repo}`,
    ts: typeof raw.ts === "string" ? raw.ts : "",
    category,
    ...(categoryLabel ? { categoryLabel } : {}),
  };
}

export function normalizeProjects(raw: unknown): ProjectCard[] {
  if (!Array.isArray(raw)) return [];
  const out: ProjectCard[] = [];
  for (const item of raw) {
    const card = normalizeProjectCard(item);
    if (card) out.push(card);
  }
  return out;
}

function projectsFromPayload(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (isRecord(payload) && Array.isArray(payload.projects)) return payload.projects;
  return [];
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

export function createGittokAdapter(provider: Provider): SiteAdapter {
  return {
    async getProjects() {
      return normalizeProjects(await provider.getProjects());
    },
    async getFeaturedProjects() {
      if (!provider.getFeaturedProjects) return [];
      return normalizeProjects(projectsFromPayload(await provider.getFeaturedProjects()));
    },
    async getProjectIndex() {
      if (!provider.getProjectIndex) throw new Error("provider 不支持项目索引");
      return (await provider.getProjectIndex()) as ProjectIndex;
    },
    async getProjectPage(page: number) {
      if (!provider.getProjectPage) return [];
      return normalizeProjects(projectsFromPayload(await provider.getProjectPage(page)));
    },
    async getCategoryIndex() {
      if (!provider.getCategoryIndex) throw new Error("provider 不支持分类索引");
      return (await provider.getCategoryIndex()) as CategoryIndex;
    },
    async getCategoryPage(category: string, page: number) {
      if (!provider.getCategoryPage) return [];
      return normalizeProjects(projectsFromPayload(await provider.getCategoryPage(category, page)));
    },
    async getDetail(repo: string) {
      const text = await provider.getDetail(repo);
      if (text === null) return null;
      return normalizeDetailShard(text);
    },
  };
}
