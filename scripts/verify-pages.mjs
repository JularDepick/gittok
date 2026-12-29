/* 校验 Pages 部署包完整性;缺失或结构异常时以非零状态退出。 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const root = path.resolve(process.argv[2] ?? "pages");
const requiredFiles = [
  "index.html",
  "data/manifest.json",
  "data/indexes/projects.json",
  "data/indexes/categories.json",
  "data/projects/featured.json",
];

async function main() {
  for (const relative of requiredFiles) {
    const file = path.join(root, relative);
    const info = await stat(file);
    if (!info.isFile() || info.size === 0) throw new Error(`Pages 包缺少有效文件: ${relative}`);
  }
  const assets = await stat(path.join(root, "assets"));
  if (!assets.isDirectory()) throw new Error("Pages 包缺少 assets 目录");
  const manifest = JSON.parse(await readFile(path.join(root, "data", "manifest.json"), "utf8"));
  const counts = manifest?.counts;
  if (!counts || counts.projects <= 0 || counts.pages <= 0 || counts.details <= 0) {
    throw new Error("Pages 包数据清单计数无效");
  }
  console.log(JSON.stringify({ root, counts }));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
