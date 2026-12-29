/* 将 Nuxt/Nitro 的 dist/public 内容提升到 dist/ 根目录,产物可直接部署。 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { createLogger } from "../../scripts/lib/logger.mjs";
import { SITE_DIST_DIR } from "../../scripts/lib/paths.mjs";
import { createBuildInfo } from "./build-info.mjs";

const SCOPE = "finalize-dist";
const logger = createLogger(SCOPE);
const publicDir = path.join(SITE_DIST_DIR, "public");
const dataDateText = createBuildInfo().updatedAtDateText;
const introHtml = [
  '<noscript>',
  '<style>.seo-intro{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}</style>',
  '<main class="seo-intro">',
  '<h2>用中文浏览 GitHub 好项目</h2>',
  `<p>Gittok 汇集 GitHub 开源项目，提供推荐、热门、${dataDateText} 频道、乐趣与关注频道，以及 AI、创意、工具和资源分类。你可以按项目名、描述、标签和创作者搜索，查看项目简介与深度解读，并在本地管理喜欢、收藏夹和关注。</p>`,
  `<p>站点数据 ${dataDateText} 更新，所有互动数据保存在当前浏览器，并支持备份导出与恢复。</p>`,
  `<p>频道：推荐、热门、${dataDateText}、乐趣、关注；分类：AI、创意、工具、资源。</p>`,
  '</main>',
  '</noscript>',
].join("");

if (!fs.existsSync(path.join(publicDir, "index.html"))) {
  logger.error("site/dist/public/index.html 不存在,终止");
  process.exit(1);
}
for (const name of fs.readdirSync(publicDir)) {
  fs.renameSync(path.join(publicDir, name), path.join(SITE_DIST_DIR, name));
}
fs.rmSync(publicDir, { recursive: true, force: true });
fs.rmSync(path.join(SITE_DIST_DIR, "nitro.json"), { force: true });
const indexPath = path.join(SITE_DIST_DIR, "index.html");
const indexHtml = fs.readFileSync(indexPath, "utf8");
if (!indexHtml.includes('<div id="__nuxt"></div>')) {
  logger.error("site/dist/index.html 缺少 Nuxt 挂载点,终止");
  process.exit(1);
}
fs.writeFileSync(indexPath, indexHtml.replace('<div id="__nuxt"></div>', `<div id="__nuxt">${introHtml}</div>`));
logger.info("产物已整理到 site/dist");
