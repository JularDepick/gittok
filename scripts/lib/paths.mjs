/* 仓库与构建目录的统一绝对路径。 */
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const LIB_DIR = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.resolve(LIB_DIR, "../..");
export const SITE_DIR = path.join(ROOT_DIR, "site");
export const SITE_DIST_DIR = path.join(SITE_DIR, "dist");
export const BUILD_DIR = path.join(ROOT_DIR, "build");
export const RELEASE_PAGES_DIR = path.join(ROOT_DIR, "release", "pages");

export function resolveFromCwd(target) {
  return path.resolve(process.cwd(), target);
}
