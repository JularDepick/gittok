/** 同站静态数据 provider:通过相对路径读取 data/ 下的分片与索引。 */

import type { CategoryIndex, ProjectIndex } from "../model/project-data.ts";
import { detailShardPath } from "../details/detail-shards.ts";
import type { Provider } from "./types.ts";

export const SITE_DATA_PROVIDER_ID = "site-data";
export const SITE_DATA_BASE = "./data/";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function projectsOf(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (isRecord(payload) && Array.isArray(payload.projects)) return payload.projects;
  return [];
}

export function createSiteDataProvider(base: string = SITE_DATA_BASE): Provider {
  const root = base.endsWith("/") ? base : `${base}/`;
  const jsonCache = new Map<string, Promise<unknown>>();

  function fetchJson<T>(file: string): Promise<T> {
    const cached = jsonCache.get(file);
    if (cached) return cached as Promise<T>;
    const request = (async () => {
      const response = await fetch(`${root}${file}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${file}`);
      return (await response.json()) as T;
    })().catch((error) => {
      jsonCache.delete(file);
      throw error;
    });
    jsonCache.set(file, request);
    return request;
  }

  async function fetchText(file: string): Promise<string | null> {
    const response = await fetch(`${root}${file}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${file}`);
    return await response.text();
  }

  async function getProjectIndex(): Promise<ProjectIndex> {
    return await fetchJson<ProjectIndex>("indexes/projects.json");
  }

  async function getCategoryIndex(): Promise<CategoryIndex> {
    return await fetchJson<CategoryIndex>("indexes/categories.json");
  }

  async function getFeaturedProjects(): Promise<unknown[]> {
    return projectsOf(await fetchJson("projects/featured.json"));
  }

  async function getProjectPage(page: number): Promise<unknown[]> {
    const index = await getProjectIndex();
    const meta = index.pages[page];
    if (!meta) return [];
    return projectsOf(await fetchJson(meta.file));
  }

  async function getCategoryPage(category: string, page: number): Promise<unknown[]> {
    const index = await getCategoryIndex();
    const entry = index.categories.find((item) => item.key === category);
    const meta = entry?.pages[page];
    if (!meta) return [];
    return projectsOf(await fetchJson(meta.file));
  }

  async function getProjects(): Promise<unknown[]> {
    const [index, featured] = await Promise.all([getProjectIndex(), getFeaturedProjects()]);
    const payloads = await Promise.all(index.pages.map((meta) => fetchJson(meta.file)));
    return [...featured, ...payloads.flatMap((payload) => projectsOf(payload))];
  }

  return {
    id: SITE_DATA_PROVIDER_ID,
    format: "gittok",
    getProjects,
    getFeaturedProjects,
    getProjectIndex,
    getProjectPage,
    getCategoryIndex,
    getCategoryPage,
    async getDetail(repo: string) {
      const [owner, name, ...rest] = repo.split("/");
      if (!owner || !name || rest.length > 0) return null;
      return await fetchText(detailShardPath(repo));
    },
  };
}
