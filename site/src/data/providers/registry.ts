/**
 * 数据来源登记表:开发期代码,列出可用 provider 及各自的 provider 兼容格式。
 */

import type { ProviderEntry } from "./types.ts";
import { createUpstreamPagesProvider, UPSTREAM_PAGES_ID } from "./upstream-pages.ts";

export const PROVIDER_REGISTRY: readonly ProviderEntry[] = [
  {
    id: UPSTREAM_PAGES_ID,
    name: "上游 Pages 站点",
    format: "gitok",
    create: () => createUpstreamPagesProvider(),
  },
];

export const DEFAULT_PROVIDER_ID = UPSTREAM_PAGES_ID;

export function findProviderEntry(id: string): ProviderEntry {
  const entry = PROVIDER_REGISTRY.find((item) => item.id === id);
  if (!entry) throw new Error(`未登记的数据来源 provider: ${id}`);
  return entry;
}
