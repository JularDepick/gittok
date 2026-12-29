/* 下载上游站点在线数据到原始数据目录。 */
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { parseCliArgs, runCli } from "./lib/cli.mjs";
import { formatBytes } from "./lib/format.mjs";
import { createLogger } from "./lib/logger.mjs";

const SCOPE = "fetch-upstream";
const DEFAULT_BASE = "https://chestnuts-sisyphus.github.io/gittok/";
const FILES = ["feed.json", "feed-head.json", "feed-details.json"];

function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function download(url, name, logger) {
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      logger.debug(`请求 ${url}${attempt > 1 ? ` (第 ${attempt} 次)` : ""}`);
      const response = await fetch(url, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const parsed = JSON.parse(text);
      const valid = name === "feed-details.json"
        ? parsed && typeof parsed === "object" && !Array.isArray(parsed)
        : Array.isArray(parsed);
      if (!valid) throw new Error("JSON 结构不符合预期");
      return text;
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        logger.debug(`${name} 下载失败,准备重试: ${error instanceof Error ? error.message : String(error)}`);
        await delay(attempt * 1500);
      }
    }
  }
  throw new Error(`下载 ${name} 失败: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2), {
    out: { type: "string", default: "upstream-data" },
    base: { type: "string", default: DEFAULT_BASE },
    debug: { type: "boolean", default: false },
  });
  const logger = createLogger(SCOPE, { debug: options.debug });
  const outDir = path.resolve(process.cwd(), options.out);
  const base = options.base.replace(/\/+$/, "") + "/";
  logger.info(`下载上游数据 -> ${outDir}`);
  await mkdir(outDir, { recursive: true });
  let totalBytes = 0;
  for (const name of FILES) {
    const url = `${base}data/${name}`;
    const text = await download(url, name, logger);
    await writeFile(path.join(outDir, name), text, "utf8");
    const bytes = Buffer.byteLength(text, "utf8");
    totalBytes += bytes;
    logger.debug(`${name}: ${formatBytes(bytes)}, sha256=${sha256(text)}`);
  }
  logger.info(`完成: ${FILES.length} 个文件, ${formatBytes(totalBytes)}`);
}

runCli(SCOPE, main);
