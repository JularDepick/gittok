/**
 * 数据来源登记表:开发期代码,列出可用 provider 及各自的 provider 兼容格式。
 */

import type { ProviderEntry } from "./types.ts";
import { createSiteDataProvider, SITE_DATA_PROVIDER_ID } from "./site-data.ts";

export const PROVIDER_REGISTRY: readonly ProviderEntry[] = [
  {
    id: SITE_DATA_PROVIDER_ID,
    name: "同站静态数据",
    format: "gittok",
    create: () => createSiteDataProvider(),
  },
];

export const DEFAULT_PROVIDER_ID = SITE_DATA_PROVIDER_ID;

export function findProviderEntry(id: string): ProviderEntry {
  const entry = PROVIDER_REGISTRY.find((item) => item.id === id);
  if (!entry) throw new Error(`未登记的数据来源 provider: ${id}`);
  return entry;
}
