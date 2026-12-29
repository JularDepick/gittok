/* 将 Nuxt/Nitro 的 dist/public 内容提升到 dist/ 根目录,产物可直接部署。 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const publicDir = path.join(dist, "public");
if (!fs.existsSync(path.join(publicDir, "index.html"))) {
  console.error("[finalize-dist] dist/public/index.html 不存在,终止");
  process.exit(1);
}
for (const name of fs.readdirSync(publicDir)) {
  fs.renameSync(path.join(publicDir, name), path.join(dist, name));
}
fs.rmSync(publicDir, { recursive: true, force: true });
fs.rmSync(path.join(dist, "nitro.json"), { force: true });
/* 站点使用 hash 路由,不需要 Nuxt 生成的 SPA 回退页与错误页预取资源。 */
for (const name of ["200.html", "404.html"]) {
  fs.rmSync(path.join(dist, name), { force: true });
}
const assetsDir = path.join(dist, "assets");
const assetFiles = new Set(
  fs.existsSync(assetsDir)
    ? fs.readdirSync(assetsDir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name)
    : [],
);
const htmlPath = path.join(dist, "index.html");
const html0 = fs.readFileSync(htmlPath, "utf8");
const prefetchLines = html0
  .split(/\r?\n/)
  .filter((line) => line.includes('rel="prefetch"') && /\.\/assets\/error-(?:404|500)\./.test(line));
const removed = new Set();
for (const line of prefetchLines) {
  for (const match of line.matchAll(/\.\/assets\/([A-Za-z0-9_.-]+)/g)) {
    const name = match[1];
    if (!assetFiles.has(name)) continue;
    fs.rmSync(path.join(assetsDir, name), { force: true });
    removed.add(name);
  }
}
const cleaned = html0
  .split(/\r?\n/)
  .filter((line) => !prefetchLines.includes(line))
  .join("\n");
if (cleaned !== html0) fs.writeFileSync(htmlPath, cleaned, "utf8");
console.log(`[finalize-dist] 产物已整理到 dist/(移除 ${removed.size} 个 Nuxt 错误页预取资源)`);
