/* 静态服务站点产物;使用标准 --path 标志指定 index.html 所在目录。 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json",
};

/* --path <dir> 或 --path=<dir>; 相对路径以当前工作目录为基址。 */
function parseArgs(argv) {
  let target = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--path") {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error("--path 需要一个目录参数");
      target = value;
    } else if (arg.startsWith("--path=")) {
      const value = arg.slice("--path=".length);
      if (!value) throw new Error("--path 不能为空");
      target = value;
    } else {
      throw new Error(`未知参数: ${arg}`);
    }
  }
  return target ? path.resolve(process.cwd(), target) : defaultRoot;
}

let root;
try {
  root = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`[start] ${error instanceof Error ? error.message : String(error)}`);
  console.error("[start] 用法: node site/scripts/start-dist.mjs --path <目录>  (或 --path=<目录>)");
  process.exit(1);
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`[start] 无效端口: ${process.env.PORT}`);
  process.exit(1);
}
if (!fs.existsSync(path.join(root, "index.html"))) {
  console.error(`[start] ${path.join(root, "index.html")} 不存在,请先构建站点或组装 Pages 包`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  try {
    const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const rel = urlPath === "/" ? "/index.html" : urlPath;
    let file = path.resolve(root, "." + rel);
    if (!file.startsWith(root + path.sep) && file !== root) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      if (path.extname(rel)) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }
      file = path.join(root, "index.html");
    }
    res.writeHead(200, {
      "content-type": mimeTypes[path.extname(file).toLowerCase()] || "application/octet-stream",
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(file).pipe(res);
  } catch {
    res.writeHead(500);
    res.end("Internal Server Error");
  }
});

server.listen(port, host, () => {
  const displayHost = host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host;
  console.log(`[start] 根目录: ${root}`);
  console.log(`[start] 监听地址: http://${host}:${port}`);
  console.log(`[start] 本地访问: http://${displayHost}:${port}`);
});
