/* 在本地按 CI 流程组装完整 Pages 包并复制到 release/pages。 */
import fs from "node:fs";
import { cp, mkdir, readFile, rm, symlink, unlink } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { parseCliArgs, runCli } from "./lib/cli.mjs";
import { formatBytes, formatDuration } from "./lib/format.mjs";
import { measureDirectory, pathExists } from "./lib/fs.mjs";
import { createLogger } from "./lib/logger.mjs";
import { BUILD_DIR, RELEASE_PAGES_DIR, ROOT_DIR, SITE_DIST_DIR } from "./lib/paths.mjs";
import { pnpmInvocation, runLoggedCommand } from "./lib/process.mjs";

const SCOPE = "release-pages";
const LOGS_DIR = path.join(BUILD_DIR, "logs");
const UPSTREAM_DIR = path.join(BUILD_DIR, "upstream-data");
const DATA_DIR = path.join(BUILD_DIR, "data");
const SITE_DIST_COPY = path.join(BUILD_DIR, "site-dist");
const PAGES_DIR = path.join(BUILD_DIR, "pages");
const ROOT_DATA_LINK = path.join(ROOT_DIR, "data");
const TOTAL_STEPS = 5;

const rel = (target) => (path.relative(ROOT_DIR, target).split(path.sep).join("/") || ".");

async function main() {
  const options = parseCliArgs(process.argv.slice(2), {
    debug: { type: "boolean", default: false },
    "cache-first": { type: "boolean", default: false },
    clean: { type: "boolean", default: false },
  });
  const logger = createLogger(SCOPE, { debug: options.debug });
  const debugArgs = options.debug ? ["--debug"] : [];
  const startedAt = Date.now();
  let step = 0;

  const runPnpm = (args, logName, label, name) => runLoggedCommand({
    ...pnpmInvocation(args),
    cwd: ROOT_DIR,
    logPath: path.join(LOGS_DIR, logName),
    logger,
    label,
    name,
  });
  const runNode = (script, args, logName, name = script) => runLoggedCommand({
    command: "node",
    args: [rel(path.join(ROOT_DIR, "scripts", script)), ...args],
    display: ["node", `scripts/${script}`, ...args].join(" "),
    cwd: ROOT_DIR,
    logPath: path.join(LOGS_DIR, logName),
    logger,
    name,
  });
  const runStep = async (title, action) => {
    step++;
    logger.info(`[${step}/${TOTAL_STEPS}] ${title}`);
    const stepStartedAt = Date.now();
    await action();
    logger.debug(`[${step}/${TOTAL_STEPS}] 完成 (${formatDuration(Date.now() - stepStartedAt)})`);
  };

  const clearRootDataLink = async () => {
    if (!(await pathExists(ROOT_DATA_LINK))) return;
    const stats = await fs.promises.lstat(ROOT_DATA_LINK);
    if (stats.isSymbolicLink() || stats.isJunction?.()) await unlink(ROOT_DATA_LINK);
    else await rm(ROOT_DATA_LINK, { recursive: true, force: true });
  };

  const cacheFirst = options["cache-first"] === true;
  const hasCachedUpstream = cacheFirst && ["feed.json", "feed-head.json", "feed-details.json"].every((name) =>
    fs.existsSync(path.join(UPSTREAM_DIR, name)),
  );
  logger.debug(`工作目录: ${ROOT_DIR}`);
  if (!hasCachedUpstream) {
    await rm(BUILD_DIR, { recursive: true, force: true });
    await mkdir(LOGS_DIR, { recursive: true });
    await mkdir(UPSTREAM_DIR, { recursive: true });
    await mkdir(DATA_DIR, { recursive: true });
    await runStep("下载上游数据", () =>
      runNode("fetch-upstream.mjs", ["--out", rel(UPSTREAM_DIR), ...debugArgs], "01-fetch-upstream.log", "下载上游数据"),
    );
  } else {
    await mkdir(LOGS_DIR, { recursive: true });
    await mkdir(DATA_DIR, { recursive: true });
    await clearRootDataLink();
    step++;
    logger.info(`[${step}/${TOTAL_STEPS}] 沿用本地上游数据`);
  }
  await runStep("生成站点分片", () =>
    runNode("shard-data.mjs", ["--input", rel(UPSTREAM_DIR), "--output", rel(DATA_DIR), ...debugArgs], "02-shard-data.log", "生成站点分片"),
  );
  await runStep("构建 site 并保存产物", async () => {
    let linked = false;
    try {
      await clearRootDataLink();
      await symlink(DATA_DIR, ROOT_DATA_LINK, process.platform === "win32" ? "junction" : "dir");
      linked = true;
      await runPnpm(["--dir", "site", "build", ...(options.clean ? ["--clean"] : [])], "03-build-site.log", "site", "构建 site");
      if (!(await pathExists(path.join(SITE_DIST_DIR, "index.html")))) throw new Error("site 构建入口不存在");
      await rm(SITE_DIST_COPY, { recursive: true, force: true });
      await cp(SITE_DIST_DIR, SITE_DIST_COPY, { recursive: true });
    } finally {
      if (linked) await unlink(ROOT_DATA_LINK);
    }
  });
  await runStep("组装 Pages 包", () =>
    runNode("assemble-pages.mjs", ["--site-dist", rel(SITE_DIST_COPY), "--data", rel(DATA_DIR), "--out", rel(PAGES_DIR), ...debugArgs], "04-assemble-pages.log", "组装 Pages 包"),
  );
  await runStep("校验 Pages 包", () =>
    runNode("verify-pages.mjs", ["--path", rel(PAGES_DIR), ...debugArgs], "05-verify-pages.log", "校验 Pages 包"),
  );

  await rm(RELEASE_PAGES_DIR, { recursive: true, force: true });
  await mkdir(path.dirname(RELEASE_PAGES_DIR), { recursive: true });
  await cp(PAGES_DIR, RELEASE_PAGES_DIR, { recursive: true });

  const manifest = JSON.parse(await readFile(path.join(RELEASE_PAGES_DIR, "data", "manifest.json"), "utf8"));
  const measured = await measureDirectory(RELEASE_PAGES_DIR);
  logger.info(`完成: ${manifest.counts.projects} 个项目, ${measured.files} 个文件, ${formatBytes(measured.bytes)} -> ${rel(RELEASE_PAGES_DIR)} (${formatDuration(Date.now() - startedAt)})`);
  logger.debug(`日志目录: ${rel(LOGS_DIR)}`);
}

runCli(SCOPE, main);
