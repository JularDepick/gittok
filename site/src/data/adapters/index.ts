/**
 * 适配层入口。
 * 从数据来源登记表解析 provider,按 provider 兼容格式创建适配器;当前仅支持 gittok 格式。
 */

import { DEFAULT_PROVIDER_ID, findProviderEntry } from "../providers/registry.ts";
import type { ProviderEntry } from "../providers/types.ts";
import { createGittokAdapter } from "./gittok.ts";
import type { SiteAdapter } from "./types.ts";

export type { SiteAdapter } from "./types.ts";
export type { Provider, ProviderEntry, ProviderFormat } from "../providers/types.ts";
export { createGittokAdapter, normalizeProjects, normalizeProjectCard } from "./gittok.ts";

export function createAdapterForProvider(entry: ProviderEntry): SiteAdapter {
  switch (entry.format) {
    case "gittok":
      return createGittokAdapter(entry.create());
    default: {
      const unsupported: never = entry.format;
      throw new Error(`不支持的 provider 兼容格式: ${String(unsupported)}`);
    }
  }
}

let activeAdapter: SiteAdapter = createAdapterForProvider(findProviderEntry(DEFAULT_PROVIDER_ID));

export function getAdapter(): SiteAdapter {
  return activeAdapter;
}

export function setAdapter(adapter: SiteAdapter): void {
  activeAdapter = adapter;
}

export function selectProvider(id: string): void {
  activeAdapter = createAdapterForProvider(findProviderEntry(id));
}
