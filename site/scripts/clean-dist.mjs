/* 构建前清空产物目录,避免旧哈希文件残留。 */
import { rmSync } from "node:fs";
import { createLogger } from "../../scripts/lib/logger.mjs";
import { SITE_DIST_DIR } from "../../scripts/lib/paths.mjs";

const logger = createLogger("clean-dist");
rmSync(SITE_DIST_DIR, { recursive: true, force: true });
logger.info("已清空 site/dist");
