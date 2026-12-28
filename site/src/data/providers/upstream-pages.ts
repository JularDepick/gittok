/**
 * 上游 Pages 站点 provider:按 gitok 格式提供原始数据。
 */

import type { Provider } from "./types.ts";

export const UPSTREAM_PAGES_ID = "upstream-pages";
export const UPSTREAM_PAGES_ORIGIN = "https://chestnuts-sisyphus.github.io/gittok";

export function createUpstreamPagesProvider(origin: string = UPSTREAM_PAGES_ORIGIN): Provider {
  const base = origin.replace(/\/+$/, "");

  async function fetchJson(path: string): Promise<unknown> {
    const response = await fetch(`${base}/${path}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as unknown;
  }

  async function fetchText(path: string): Promise<string | null> {
    const response = await fetch(`${base}/${path}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  }

  return {
    id: UPSTREAM_PAGES_ID,
    format: "gitok",
    async getFeed() {
      return await fetchJson("data/feed.json");
    },
    async getHeadFeed() {
      return await fetchJson("data/feed-head.json");
    },
    async getDetail(repo: string) {
      const [owner, name, ...rest] = repo.split("/");
      if (!owner || !name || rest.length > 0) return null;
      return await fetchText(`data/details/${owner.toLowerCase()}/${name.toLowerCase()}.json`);
    },
    async getDetailCardTable() {
      const text = await fetchText("data/feed-details.json");
      if (text === null) throw new Error("HTTP 404");
      return text;
    },
  };
}
