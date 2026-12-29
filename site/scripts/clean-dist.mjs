/* 构建前清理中间产物,默认保留 site/dist 复用;--clean 时全量清理。 */
import { rmSync, existsSync } from "node:fs";
import path from "node:path";
import { createLogger } from "../../scripts/lib/logger.mjs";
import { SITE_DIST_DIR } from "../../scripts/lib/paths.mjs";

const logger = createLogger("clean-dist");
const clean = process.argv.includes("--clean");
if (clean) {
  rmSync(SITE_DIST_DIR, { recursive: true, force: true });
  logger.info("已清空 site/dist");
} else {
  for (const name of ["public", "nitro.json"]) {
    const target = path.join(SITE_DIST_DIR, name);
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  }
  logger.info("已清理中间产物,保留 site/dist");
}
