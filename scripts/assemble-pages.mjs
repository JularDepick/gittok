/* 将站点构建产物与数据目录整合为最终 Pages 部署包。 */
import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { parseCliArgs, runCli } from "./lib/cli.mjs";
import { formatBytes } from "./lib/format.mjs";
import { measureDirectory, pathExists } from "./lib/fs.mjs";
import { createLogger } from "./lib/logger.mjs";

const SCOPE = "assemble-pages";

async function main() {
  const options = parseCliArgs(process.argv.slice(2), {
    "site-dist": { type: "string", default: "site/dist" },
    data: { type: "string", default: "data" },
    out: { type: "string", default: "pages" },
    force: { type: "boolean", default: false },
    debug: { type: "boolean", default: false },
  });
  const logger = createLogger(SCOPE, { debug: options.debug });
  const siteDist = path.resolve(process.cwd(), options["site-dist"]);
  const dataDir = path.resolve(process.cwd(), options.data);
  const outDir = path.resolve(process.cwd(), options.out);
  if (outDir === process.cwd() || outDir === path.parse(outDir).root) throw new Error("输出目录不能是工作目录或磁盘根目录");
  if (path.basename(outDir) !== "pages" && !options.force) throw new Error("输出目录应以 pages 结尾;如确需使用其他目录请加 --force");
  if (!(await pathExists(path.join(siteDist, "index.html")))) throw new Error(`站点入口不存在: ${path.join(siteDist, "index.html")}`);
  if (!(await pathExists(path.join(dataDir, "manifest.json")))) throw new Error(`数据清单不存在: ${path.join(dataDir, "manifest.json")}`);

  logger.info(`组装 Pages 包 -> ${outDir}`);
  logger.debug(`站点产物: ${siteDist}`);
  logger.debug(`数据目录: ${dataDir}`);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await cp(siteDist, outDir, { recursive: true });
  await cp(dataDir, path.join(outDir, "data"), { recursive: true });
  await mkdir(path.join(outDir, "repo-assets", "images"), { recursive: true });
  await cp(path.resolve("repo-assets", "images", "repository-open-graph.png"), path.join(outDir, "repo-assets", "images", "repository-open-graph.png"));
  if (!(await pathExists(path.join(outDir, "data", "manifest.json")))) throw new Error("Pages 包缺少 data/manifest.json");
  const measured = await measureDirectory(outDir);
  logger.info(`完成: ${measured.files} 个文件, ${formatBytes(measured.bytes)}`);
}

runCli(SCOPE, main);
