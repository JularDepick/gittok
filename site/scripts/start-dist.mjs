import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* 静态服务站点产物;可传入目录参数以托管组装后的 Pages 包。 */
const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const root = process.argv[2] ? path.resolve(process.cwd(), process.argv[2]) : defaultRoot;
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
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
  console.log(`[start] 本地访问地址: http://localhost:${port}`);
});
