/* 将站点构建产物与数据目录整合为最终 Pages 部署包。 */
import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith("--")) continue;
    const name = key.slice(2);
    const value = argv[i + 1];
    if (value && !value.startsWith("--")) {
      out[name] = value;
      i++;
    } else {
      out[name] = true;
    }
  }
  return out;
}

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function measure(dir) {
  let files = 0;
  let bytes = 0;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const child = await measure(full);
      files += child.files;
      bytes += child.bytes;
    } else {
      files++;
      bytes += (await stat(full)).size;
    }
  }
  return { files, bytes };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const siteDist = path.resolve(typeof args["site-dist"] === "string" ? args["site-dist"] : "site/dist");
  const dataDir = path.resolve(typeof args.data === "string" ? args.data : "data");
  const outDir = path.resolve(typeof args.out === "string" ? args.out : "pages");
  const force = Boolean(args.force);
  if (outDir === process.cwd() || outDir === path.parse(outDir).root) throw new Error("输出目录不能是工作目录或磁盘根目录");
  if (path.basename(outDir) !== "pages" && !force) throw new Error("输出目录应以 pages 结尾;如确需使用其他目录请加 --force");
  if (!(await exists(path.join(siteDist, "index.html")))) throw new Error(`站点入口不存在: ${path.join(siteDist, "index.html")}`);
  if (!(await exists(path.join(dataDir, "manifest.json")))) throw new Error(`数据清单不存在: ${path.join(dataDir, "manifest.json")}`);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await cp(siteDist, outDir, { recursive: true });
  await cp(dataDir, path.join(outDir, "data"), { recursive: true });
  if (!(await exists(path.join(outDir, "data", "manifest.json")))) throw new Error("Pages 包缺少 data/manifest.json");
  const measured = await measure(outDir);
  console.log(JSON.stringify({ outDir, siteDist, dataDir, files: measured.files, bytes: measured.bytes }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
