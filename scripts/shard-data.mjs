/* 读取上游原始数据并生成站点使用的分片、索引、元数据与统计。 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { parseCliArgs, runCli } from "./lib/cli.mjs";
import { createLogger } from "./lib/logger.mjs";

const SCOPE = "shard-data";
const RAW_FILES = ["feed.json", "feed-head.json", "feed-details.json"];
const CATEGORY_LABELS = { ai: "AI", fun: "创意", tool: "工具", learning: "资源" };
const LABEL_CATEGORIES = Object.fromEntries(Object.entries(CATEGORY_LABELS).map(([key, label]) => [label, key]));
const CATEGORY_ORDER = ["ai", "fun", "tool", "learning"];
const PIPELINE_VERSION = "1.0.0";

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function formatUtcDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}(UTC)`;
}

function epochOf(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const ts = new Date(value).getTime();
  return Number.isNaN(ts) ? null : ts;
}

function explicitDateOf(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatUtcDate(`${value}T00:00:00Z`);
  return formatUtcDate(value);
}

function resolveDataDateText(projects, topMeta, generatedAt) {
  for (const key of ["date", "generatedAt", "snapshotDate"]) {
    const fromMeta = explicitDateOf(topMeta?.[key]);
    if (fromMeta) return fromMeta;
  }
  let maxTs = null;
  for (const project of projects) {
    const ts = epochOf(project.ts ?? project.pushedAt);
    if (ts !== null && (maxTs === null || ts > maxTs)) maxTs = ts;
  }
  return maxTs === null ? formatUtcDate(generatedAt) : formatUtcDate(maxTs);
}

function toPosix(value) {
  return value.split(path.sep).join("/");
}

function normalizeProject(raw) {
  if (!isRecord(raw) || typeof raw.repo !== "string" || !raw.repo.includes("/")) return null;
  const { detailCn, zone, bigbros, ...rest } = raw;
  const label = typeof zone === "string" && zone ? zone : null;
  const category = typeof raw.category === "string" && CATEGORY_LABELS[raw.category] ? raw.category : (label ? LABEL_CATEGORIES[label] : null) || "tool";
  const categoryLabel = label || CATEGORY_LABELS[category];
  const source = raw.source === "bigbro" ? "curated" : raw.source;
  return { ...rest, category, categoryLabel, source };
}

function normalizeDetailValue(value) {
  if (typeof value === "string" && value.length > 0) return value;
  if (isRecord(value) && typeof value.detailCn === "string" && value.detailCn.length > 0) return value.detailCn;
  return null;
}

function shardProjects(projects, pageSize, pageMaxBytes) {
  const pages = [];
  let current = [];
  let bytes = 0;
  const flush = () => {
    if (current.length === 0) return;
    pages.push(current);
    current = [];
    bytes = 0;
  };
  for (const project of projects) {
    const size = Buffer.byteLength(JSON.stringify(project), "utf8");
    if (current.length > 0 && (current.length >= pageSize || bytes + size > pageMaxBytes)) flush();
    current.push(project);
    bytes += size;
  }
  flush();
  return pages;
}

function countBy(values) {
  const counts = new Map();
  for (const value of values) {
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count }));
}

function pageMeta(file, projects, page, category) {
  const payload = category ? { category, page, count: projects.length, projects } : { page, count: projects.length, projects };
  const text = JSON.stringify(payload);
  return { file, count: projects.length, bytes: Buffer.byteLength(text, "utf8"), firstRepo: projects[0]?.repo ?? null, lastRepo: projects[projects.length - 1]?.repo ?? null, text };
}

async function writeJson(file, value, pretty = false) {
  await mkdir(path.dirname(file), { recursive: true });
  const text = pretty ? JSON.stringify(value, null, 2) + "\n" : JSON.stringify(value);
  await writeFile(file, text, "utf8");
  return Buffer.byteLength(text, "utf8");
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2), {
    input: { type: "string", default: "upstream-data" },
    output: { type: "string", default: "data" },
    "page-size": { type: "string", default: "100" },
    "page-max-bytes": { type: "string", default: String(200 * 1024) },
    "source-url": { type: "string", default: "https://chestnuts-sisyphus.github.io/gittok/" },
    force: { type: "boolean", default: false },
    debug: { type: "boolean", default: false },
  });
  const logger = createLogger(SCOPE, { debug: options.debug });
  const inputDir = path.resolve(process.cwd(), options.input);
  const outDir = path.resolve(process.cwd(), options.output);
  const pageSize = Number(options["page-size"]);
  const pageMaxBytes = Number(options["page-max-bytes"]);
  const sourceUrl = options["source-url"];
  const force = options.force;
  if (!Number.isInteger(pageSize) || pageSize <= 0) throw new Error("page-size 必须是正整数");
  if (!Number.isFinite(pageMaxBytes) || pageMaxBytes <= 0) throw new Error("page-max-bytes 必须是正数");
  if (outDir === process.cwd() || outDir === path.parse(outDir).root) throw new Error("输出目录不能是工作目录或磁盘根目录");
  if (path.basename(outDir) !== "data" && !force) throw new Error("输出目录应以 data 结尾;如确需使用其他目录请加 --force");
  logger.info(`生成站点分片: ${inputDir} -> ${outDir}`);

  const raw = {};
  const sourceFiles = [];
  for (const name of RAW_FILES) {
    const text = await readFile(path.join(inputDir, name), "utf8");
    raw[name] = JSON.parse(text);
    sourceFiles.push({ name, bytes: Buffer.byteLength(text, "utf8"), sha256: sha256(text) });
  }
  if (!Array.isArray(raw["feed.json"])) throw new Error("feed.json 必须是数组");
  if (!Array.isArray(raw["feed-head.json"])) throw new Error("feed-head.json 必须是数组");
  if (!isRecord(raw["feed-details.json"])) throw new Error("feed-details.json 必须是对象");

  const feed = [];
  const feedSeen = new Set();
  for (const item of raw["feed.json"]) {
    const project = normalizeProject(item);
    if (!project || feedSeen.has(project.repo)) continue;
    feedSeen.add(project.repo);
    feed.push(project);
  }
  const feedByRepo = new Map(feed.map((project) => [project.repo, project]));
  const featured = [];
  const featuredSeen = new Set();
  for (const item of raw["feed-head.json"]) {
    const project = normalizeProject(item);
    if (!project || featuredSeen.has(project.repo)) continue;
    featuredSeen.add(project.repo);
    featured.push(feedByRepo.get(project.repo) ?? project);
  }
  const tail = feed.filter((project) => !featuredSeen.has(project.repo));
  const canonical = [...featured, ...tail];
  if (canonical.length !== feed.length) throw new Error(`项目总数不一致: canonical=${canonical.length}, feed=${feed.length}`);

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const generatedAt = new Date().toISOString();
  const dataDateText = resolveDataDateText(canonical, raw["feed.json"], generatedAt);

  const featuredFile = "projects/featured.json";
  const featuredBytes = await writeJson(path.join(outDir, featuredFile), { count: featured.length, projects: featured });

  const tailPages = shardProjects(tail, pageSize, pageMaxBytes);
  const projectPages = [];
  for (let index = 0; index < tailPages.length; index++) {
    const projects = tailPages[index];
    const file = `projects/pages/page-${String(index).padStart(3, "0")}.json`;
    const meta = pageMeta(file, projects, index);
    await writeJson(path.join(outDir, file), { page: index, count: projects.length, projects });
    projectPages.push({ file, count: meta.count, bytes: meta.bytes, firstRepo: meta.firstRepo, lastRepo: meta.lastRepo });
  }

  const categories = [];
  let categoryPageCount = 0;
  for (const key of CATEGORY_ORDER) {
    const label = CATEGORY_LABELS[key];
    const projects = canonical.filter((project) => project.category === key);
    const pages = shardProjects(projects, pageSize, pageMaxBytes);
    const pageMetas = [];
    for (let index = 0; index < pages.length; index++) {
      const pageProjects = pages[index];
      const file = `categories/${key}/pages/page-${String(index).padStart(3, "0")}.json`;
      const meta = pageMeta(file, pageProjects, index, key);
      await writeJson(path.join(outDir, file), { category: key, page: index, count: pageProjects.length, projects: pageProjects });
      pageMetas.push({ file, count: meta.count, bytes: meta.bytes, firstRepo: meta.firstRepo, lastRepo: meta.lastRepo });
      categoryPageCount++;
    }
    categories.push({ key, label, count: projects.length, pages: pageMetas });
  }

  const detailTable = raw["feed-details.json"];
  const detailByRepo = new Map();
  for (const [repo, value] of Object.entries(detailTable)) detailByRepo.set(repo, normalizeDetailValue(value));
  let detailCount = 0;
  let withDetail = 0;
  let detailBytes = 0;
  for (const project of canonical) {
    const parts = project.repo.split("/");
    if (parts.length !== 2) throw new Error(`repo 路径不合法: ${project.repo}`);
    const [owner, name] = parts;
    if (!/^[a-z0-9._-]+$/i.test(owner) || !/^[a-z0-9._-]+$/i.test(name)) throw new Error(`repo 路径包含不安全字符: ${project.repo}`);
    const detailCn = detailByRepo.get(project.repo) ?? null;
    const file = `details/${owner.toLowerCase()}/${name.toLowerCase()}.json`;
    detailBytes += await writeJson(path.join(outDir, file), { detailCn });
    detailCount++;
    if (detailCn) withDetail++;
  }

  const projectIndex = {
    featured: { file: featuredFile, count: featured.length },
    pageSize,
    pageMaxBytes,
    totalCount: canonical.length,
    tailCount: tail.length,
    pages: projectPages,
  };
  const categoryIndex = { categories };
  await writeJson(path.join(outDir, "indexes/projects.json"), projectIndex, true);
  await writeJson(path.join(outDir, "indexes/categories.json"), categoryIndex, true);

  const manifest = {
    schemaVersion: 1,
    format: "gittok",
    generatedAt,
    dataDateText,
    source: sourceUrl,
    counts: {
      projects: canonical.length,
      featured: featured.length,
      pages: projectPages.length,
      categories: categories.length,
      categoryPages: categoryPageCount,
      details: detailCount,
    },
    layout: {
      featured: featuredFile,
      projectIndex: "indexes/projects.json",
      categoryIndex: "indexes/categories.json",
      stats: "stats/summary.json",
      meta: "meta/build.json",
      details: "details/{owner}/{name}.json",
    },
    pageSize,
    pageMaxBytes,
  };
  await writeJson(path.join(outDir, "manifest.json"), manifest, true);

  const meta = {
    schemaVersion: 1,
    generatedAt,
    dataDateText,
    source: { url: sourceUrl, files: sourceFiles },
    pipeline: { script: "scripts/shard-data.mjs", version: PIPELINE_VERSION, pageSize, pageMaxBytes },
    ci: {
      commit: process.env.GITHUB_SHA ?? null,
      runId: process.env.GITHUB_RUN_ID ?? null,
      workflow: process.env.GITHUB_WORKFLOW ?? null,
      ref: process.env.GITHUB_REF_NAME ?? null,
    },
  };
  await writeJson(path.join(outDir, "meta/build.json"), meta, true);

  const projectBytes = canonical.reduce((sum, project) => sum + Buffer.byteLength(JSON.stringify(project), "utf8"), 0);
  const stats = {
    generatedAt,
    dataDateText,
    totals: {
      projects: canonical.length,
      featured: featured.length,
      pages: projectPages.length,
      categories: categories.length,
      categoryPages: categoryPageCount,
      details: detailCount,
    },
    categories: categories.map(({ key, label, count }) => ({ key, label, count })),
    languages: countBy(canonical.map((project) => project.language)),
    sources: countBy(canonical.map((project) => project.source)),
    topTags: countBy(canonical.flatMap((project) => (Array.isArray(project.tags) ? project.tags.map((tag) => tag?.name) : []))).slice(0, 20),
    topTopics: countBy(canonical.flatMap((project) => (Array.isArray(project.topics) ? project.topics : []))).slice(0, 20),
    bytes: { projects: projectBytes, details: detailBytes, featured: featuredBytes },
    detailCoverage: { total: detailCount, withDetail, missing: detailCount - withDetail },
  };
  await writeJson(path.join(outDir, "stats/summary.json"), stats, true);

  logger.info(`完成: ${canonical.length} 个项目, ${projectPages.length} 个项目分片, ${categoryPageCount} 个分类分片, ${detailCount} 个详情`);
  logger.debug(`分类: ${categories.map((category) => `${category.label} ${category.count}`).join(", ")}`);
  logger.debug(`详情覆盖: ${withDetail}/${detailCount}`);
}

runCli(SCOPE, main);
