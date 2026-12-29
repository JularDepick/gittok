/* 运行时从同站数据读取今日基址日期与数据更新时间。 */

import type { ProjectManifest } from "../data/model/project-data.ts";

export interface DataDateInfo {
  dataDateText: string;
}

export async function loadDataDateInfo(): Promise<DataDateInfo> {
  const response = await fetch("./data/manifest.json");
  if (!response.ok) throw new Error(`HTTP ${response.status}: data/manifest.json`);
  const manifest = (await response.json()) as Partial<ProjectManifest>;
  const dataDateText = typeof manifest.dataDateText === "string" && /^\d{4}-\d{2}-\d{2}\(UTC\)$/.test(manifest.dataDateText)
    ? manifest.dataDateText
    : "";
  return { dataDateText };
}
