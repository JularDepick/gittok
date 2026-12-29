/* 校验 Pages 部署包完整性;缺失或结构异常时以非零状态退出。 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { parseCliArgs, runCli } from "./lib/cli.mjs";
import { pathExists } from "./lib/fs.mjs";
import { createLogger } from "./lib/logger.mjs";

const SCOPE = "verify-pages";
const REQUIRED_FILES = [
  "index.html",
  "robots.txt",
  "sitemap.xml",
  "data/manifest.json",
  "data/indexes/projects.json",
  "data/indexes/categories.json",
  "data/projects/featured.json",
];

async function main() {
  const options = parseCliArgs(process.argv.slice(2), {
    path: { type: "string", default: "pages" },
    debug: { type: "boolean", default: false },
  });
  const logger = createLogger(SCOPE, { debug: options.debug });
  const root = path.resolve(process.cwd(), options.path);
  for (const relative of REQUIRED_FILES) {
    const file = path.join(root, relative);
    const info = await stat(file).catch(() => null);
    if (!info || !info.isFile() || info.size === 0) throw new Error(`Pages 包缺少有效文件: ${relative}`);
  }
  const assets = path.join(root, "assets");
  if (!(await pathExists(assets)) || !(await stat(assets)).isDirectory()) throw new Error("Pages 包缺少 assets 目录");
  const manifest = JSON.parse(await readFile(path.join(root, "data", "manifest.json"), "utf8"));
  const counts = manifest?.counts;
  if (!counts || counts.projects <= 0 || counts.pages <= 0 || counts.details <= 0) throw new Error("Pages 包数据清单计数无效");
  if (typeof manifest.dataDateText !== "string" || !/^\d{4}-\d{2}-\d{2}\(UTC\)$/.test(manifest.dataDateText)) throw new Error("Pages 包缺少有效的 dataDateText");
  logger.info(`校验通过: ${counts.projects} 个项目, ${counts.pages} 个分页, ${counts.details} 个详情 -> ${root}`);
  logger.debug(`清单计数: featured=${counts.featured}, categories=${counts.categories}, categoryPages=${counts.categoryPages}`);
}

runCli(SCOPE, main);
