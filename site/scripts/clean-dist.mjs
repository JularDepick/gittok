import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* 构建前清空产物目录,避免旧哈希文件残留。 */
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
fs.rmSync(dist, { recursive: true, force: true });
console.log("[clean-dist] 已清空 dist/");
