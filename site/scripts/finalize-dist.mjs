/* 将 Nuxt/Nitro 的 dist/public 内容提升到 dist/ 根目录,产物可直接部署。 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { createLogger } from "../../scripts/lib/logger.mjs";
import { SITE_DIST_DIR } from "../../scripts/lib/paths.mjs";

const SCOPE = "finalize-dist";
const logger = createLogger(SCOPE);
const publicDir = path.join(SITE_DIST_DIR, "public");

if (!fs.existsSync(path.join(publicDir, "index.html"))) {
  logger.error("site/dist/public/index.html 不存在,终止");
  process.exit(1);
}
for (const name of fs.readdirSync(publicDir)) {
  fs.renameSync(path.join(publicDir, name), path.join(SITE_DIST_DIR, name));
}
fs.rmSync(publicDir, { recursive: true, force: true });
fs.rmSync(path.join(SITE_DIST_DIR, "nitro.json"), { force: true });
logger.info("产物已整理到 site/dist");
