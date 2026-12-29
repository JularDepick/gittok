import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* 将 Nuxt/Nitro 的 dist/public 内容提升到 dist/ 根目录,产物可直接部署。 */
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
/* 站点使用 hash 路由,不需要 Nuxt 生成的 SPA 回退页。 */
for (const name of ["200.html", "404.html"]) {
  fs.rmSync(path.join(dist, name), { force: true });
}
console.log("[finalize-dist] 产物已整理到 dist/");
