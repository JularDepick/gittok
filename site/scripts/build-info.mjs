/* 构建期站点信息:数据更新时间、仓库与数据来源链接。 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { ROOT_DIR } from "../../scripts/lib/paths.mjs";

const dataMetaPath = path.join(ROOT_DIR, "data", "meta", "build.json");
const REPOSITORY_URL = "https://github.com/JularDepick/gittok";
const DATA_SOURCE_URL = "https://github.com/Chestnuts-Sisyphus/gittok";

function pad(value) {
  return String(value).padStart(2, "0");
}

export function formatUtcTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} (UTC)`;
}

export function formatUtcDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}(UTC)`;
}

export function createBuildInfo() {
  let updatedAt = new Date().toISOString();
  try {
    const meta = JSON.parse(readFileSync(dataMetaPath, "utf8"));
    if (typeof meta?.generatedAt === "string" && !Number.isNaN(new Date(meta.generatedAt).getTime())) {
      updatedAt = meta.generatedAt;
    }
  } catch {
    /* 数据元信息缺失时使用构建时间 */
  }
  return {
    updatedAt,
    updatedAtText: formatUtcTime(updatedAt) ?? formatUtcTime(new Date()),
    updatedAtDateText: formatUtcDate(updatedAt) ?? formatUtcDate(new Date()),
    repositoryUrl: REPOSITORY_URL,
    repositoryLabel: "JularDepick/gittok",
    dataSourceUrl: DATA_SOURCE_URL,
    dataSourceLabel: "Chestnuts-Sisyphus/gittok",
  };
}
