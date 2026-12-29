/* 站点默认增量构建:源码与构建信息未变化时复用 site/dist,变化时仅重建必要产物。 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { parseCliArgs, runCli } from "../../scripts/lib/cli.mjs";
import { createLogger } from "../../scripts/lib/logger.mjs";
import { ROOT_DIR, SITE_DIST_DIR, SITE_DIR } from "../../scripts/lib/paths.mjs";
import { pnpmInvocation, runLoggedCommand } from "../../scripts/lib/process.mjs";

const SCOPE = "incremental-build";
const STAMP_FILE = path.join(SITE_DIR, ".nuxt", "site-build-stamp.json");
const WATCH_DIR = path.join(SITE_DIR, "src");
const WATCH_FILES = [
  path.join(SITE_DIR, "package.json"),
  path.join(SITE_DIR, "pnpm-lock.yaml"),
  path.join(SITE_DIR, "nuxt.config.ts"),
  path.join(SITE_DIR, "scripts", "build-info.mjs"),
  path.join(SITE_DIR, "scripts", "clean-dist.mjs"),
  path.join(SITE_DIR, "scripts", "finalize-dist.mjs"),
  path.join(SITE_DIR, "scripts", "incremental-build.mjs"),
  path.join(ROOT_DIR, "data", "meta", "build.json"),
];

function hashOfFiles(files) {
  const hash = createHash("sha256");
  for (const file of files) {
    const rel = path.relative(ROOT_DIR, file).split(path.sep).join("/");
    hash.update(rel);
    hash.update("\0");
    if (fs.existsSync(file)) hash.update(fs.readFileSync(file));
    hash.update("\0");
  }
  return hash.digest("hex");
}

function sourceFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out.sort();
}

function fingerprint() {
  return hashOfFiles([...sourceFiles(WATCH_DIR), ...WATCH_FILES]);
}

function readStamp() {
  try {
    const parsed = JSON.parse(fs.readFileSync(STAMP_FILE, "utf8"));
    return typeof parsed?.hash === "string" ? parsed.hash : null;
  } catch {
    return null;
  }
}

function writeStamp(hash) {
  fs.mkdirSync(path.dirname(STAMP_FILE), { recursive: true });
  fs.writeFileSync(STAMP_FILE, JSON.stringify({ hash }, null, 2) + "\n", "utf8");
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2), {
    clean: { type: "boolean", default: false },
    debug: { type: "boolean", default: false },
  });
  const logger = createLogger(SCOPE, { debug: options.debug });
  const current = fingerprint();
  const cached = readStamp();
  const hasDist = fs.existsSync(path.join(SITE_DIST_DIR, "index.html"));
  const clean = options.clean === true;

  if (!clean && cached === current && hasDist) {
    logger.info("构建未变化,复用 site/dist");
    logger.debug(`指纹: ${current}`);
    return;
  }

  const args = ["--dir", "site", "build:raw"];
  if (clean) args.push("--clean");
  await runLoggedCommand({
    ...pnpmInvocation(args),
    cwd: ROOT_DIR,
    logPath: path.join(ROOT_DIR, "build", "logs", "site-build.log"),
    logger,
    label: "site",
    name: "构建 site",
  });
  writeStamp(current);
  logger.info(clean ? "已清理并全量构建 site/dist" : "已增量构建 site/dist");
  logger.debug(`指纹: ${current}`);
}

runCli(SCOPE, main);
