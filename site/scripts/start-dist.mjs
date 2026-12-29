/* 静态服务站点产物;使用标准 --path 标志指定 index.html 所在目录。 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { parseCliArgs } from "../../scripts/lib/cli.mjs";
import { createLogger } from "../../scripts/lib/logger.mjs";
import { resolveFromCwd, SITE_DIST_DIR } from "../../scripts/lib/paths.mjs";

const SCOPE = "start-dist";
const USAGE = "用法: node site/scripts/start-dist.mjs [--path <目录>] [--debug]";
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

let options;
try {
  options = parseCliArgs(process.argv.slice(2), {
    path: { type: "string" },
    debug: { type: "boolean", default: false },
  });
} catch (error) {
  console.error(`[${SCOPE}] ${error instanceof Error ? error.message : String(error)}`);
  console.error(`[${SCOPE}] ${USAGE}`);
  process.exit(1);
}

const logger = createLogger(SCOPE, { debug: options.debug });
const root = options.path ? resolveFromCwd(options.path) : SITE_DIST_DIR;
const port = Number(process.env.PORT || 61229);
const host = process.env.HOST || "0.0.0.0";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  logger.error(`无效端口: ${process.env.PORT}`);
  process.exit(1);
}
if (!fs.existsSync(path.join(root, "index.html"))) {
  logger.error(`${path.join(root, "index.html")} 不存在,请先构建站点或组装 Pages 包`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const method = req.method || "GET";
  let urlPath = "/";
  try {
    urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const rel = urlPath === "/" ? "/index.html" : urlPath;
    let file = path.resolve(root, "." + rel);
    if (!file.startsWith(root + path.sep) && file !== root) {
      logger.debug(`${method} ${urlPath} -> 403`);
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      if (path.extname(rel)) {
        logger.debug(`${method} ${urlPath} -> 404`);
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }
      file = path.join(root, "index.html");
      logger.debug(`${method} ${urlPath} -> 200 (index)`);
    } else {
      logger.debug(`${method} ${urlPath} -> 200`);
    }
    res.writeHead(200, {
      "content-type": mimeTypes[path.extname(file).toLowerCase()] || "application/octet-stream",
    });
    if (method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(file).pipe(res);
  } catch {
    logger.debug(`${method} ${urlPath} -> 500`);
    res.writeHead(500);
    res.end("Internal Server Error");
  }
});

server.on("error", (error) => {
  logger.error(`服务启动失败: ${error.message}`);
  process.exit(1);
});
server.listen(port, host, () => {
  const displayHost = host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host;
  logger.info(`站点路径: ${root}`);
  logger.info(`监听地址: http://${host}:${port}`);
  logger.info(`本地访问: http://${displayHost}:${port}`);
});
