/* 在本地按 CI 流程组装完整 Pages 包并复制到 release/pages。 */
import { spawn } from "node:child_process";
import { cp, mkdir, readFile, rm, stat, symlink, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const BUILD = path.join(ROOT, "build");
const UPSTREAM = path.join(BUILD, "upstream-data");
const DATA = path.join(BUILD, "data");
const SITE_DIST = path.join(BUILD, "site-dist");
const PAGES = path.join(BUILD, "pages");
const RELEASE_PAGES = path.join(ROOT, "release", "pages");
const LOGS = path.join(BUILD, "logs");
const SITE_OUT = path.join(ROOT, "site", "dist");
const ROOT_DATA_LINK = path.join(ROOT, "data");
const IS_WIN = process.platform === "win32";
const PNPM_COMMAND = IS_WIN ? process.env.ComSpec || "cmd.exe" : "pnpm";

function parseArgs(argv) {
  let debug = false;
  for (const arg of argv) {
    if (arg === "--") continue;
    if (arg === "--debug") debug = true;
    else throw new Error(`未知参数: ${arg}`);
  }
  return { debug };
}

function pnpmArgs(args) {
  return IS_WIN ? ["/d", "/s", "/c", "pnpm", ...args] : args;
}

function run(command, args, logName, debug) {
  const logPath = path.join(LOGS, logName);
  return new Promise((resolve, reject) => {
    if (debug) console.log(`[ci-debug] run ${command} ${args.join(" ")}`);
    const child = spawn(command, args, {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
      shell: false,
    });
    const chunks = [];
    const append = (chunk, target) => {
      const text = chunk.toString("utf8");
      chunks.push(text);
      if (debug) target.write(text);
    };
    child.stdout.on("data", (chunk) => append(chunk, process.stdout));
    child.stderr.on("data", (chunk) => append(chunk, process.stderr));
    child.on("error", (error) => {
      void writeFile(logPath, chunks.join("") + `\nERROR=${error.message}\n`, "utf8").then(() => reject(error), reject);
    });
    child.on("close", (code) => {
      const output = chunks.join("") + `\nEXIT_CODE=${code ?? "null"}\n`;
      void writeFile(logPath, output, "utf8").then(() => {
        if (code === 0) {
          if (!debug) console.log(`[ci] ${logName}: ok`);
          else console.log(`[ci-debug] ${logName}: ok, log -> ${logPath}`);
          resolve();
        } else {
          console.error(`[ci] ${logName}: failed (exit ${code}), log -> ${logPath}`);
          reject(new Error(`${logName} failed with exit code ${code}`));
        }
      }, reject);
    });
  });
}

async function exists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const { debug } = parseArgs(process.argv.slice(2));
  if (debug) console.log(`[ci-debug] root=${ROOT} debug=true`);
  await rm(BUILD, { recursive: true, force: true });
  await mkdir(LOGS, { recursive: true });
  await mkdir(UPSTREAM, { recursive: true });
  await mkdir(DATA, { recursive: true });

  await run(PNPM_COMMAND, pnpmArgs(["--dir", "site", "install", "--frozen-lockfile"]), "01-install-dependencies.log", debug);
  await run("node", ["scripts/fetch-upstream.mjs", "--out", UPSTREAM], "02-fetch-upstream.log", debug);
  await run("node", ["scripts/shard-data.mjs", "--input", UPSTREAM, "--output", DATA], "03-shard-data.log", debug);

  let linked = false;
  try {
    if (await exists(ROOT_DATA_LINK)) throw new Error(`根目录 data 已存在,无法创建临时链接: ${ROOT_DATA_LINK}`);
    await symlink(DATA, ROOT_DATA_LINK, "junction");
    linked = true;
    await run(PNPM_COMMAND, pnpmArgs(["--dir", "site", "build"]), "04-build-site.log", debug);
    if (!(await exists(path.join(SITE_OUT, "index.html")))) throw new Error("site 构建入口不存在");
    await cp(SITE_OUT, SITE_DIST, { recursive: true });
  } finally {
    if (linked) await unlink(ROOT_DATA_LINK);
  }

  await run("node", ["scripts/assemble-pages.mjs", "--site-dist", SITE_DIST, "--data", DATA, "--out", PAGES], "05-assemble-pages.log", debug);
  await run("node", ["scripts/verify-pages.mjs", PAGES], "06-verify-pages.log", debug);

  await rm(RELEASE_PAGES, { recursive: true, force: true });
  await mkdir(path.dirname(RELEASE_PAGES), { recursive: true });
  await cp(PAGES, RELEASE_PAGES, { recursive: true });

  const manifest = JSON.parse(await readFile(path.join(RELEASE_PAGES, "data", "manifest.json"), "utf8"));
  console.log(JSON.stringify({ build: BUILD, release: RELEASE_PAGES, counts: manifest.counts }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
