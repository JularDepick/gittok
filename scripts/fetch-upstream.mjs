/* 下载上游站点在线数据到原始数据目录。 */
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const DEFAULT_BASE = "https://chestnuts-sisyphus.github.io/gittok/";
const FILES = ["feed.json", "feed-head.json", "feed-details.json"];

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith("--")) continue;
    const name = key.slice(2);
    const value = argv[i + 1];
    if (value && !value.startsWith("--")) {
      out[name] = value;
      i++;
    } else {
      out[name] = true;
    }
  }
  return out;
}

function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function download(url, name) {
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const parsed = JSON.parse(text);
      const valid = name === "feed-details.json" ? parsed && typeof parsed === "object" && !Array.isArray(parsed) : Array.isArray(parsed);
      if (!valid) throw new Error("JSON 结构不符合预期");
      return text;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await sleep(attempt * 1500);
    }
  }
  throw new Error(`下载 ${name} 失败: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const outDir = path.resolve(typeof args.out === "string" ? args.out : "upstream-data");
  const base = (typeof args.base === "string" ? args.base : DEFAULT_BASE).replace(/\/+$/, "") + "/";
  await mkdir(outDir, { recursive: true });
  const files = [];
  for (const name of FILES) {
    const url = `${base}data/${name}`;
    const text = await download(url, name);
    await writeFile(path.join(outDir, name), text, "utf8");
    files.push({ name, url, bytes: Buffer.byteLength(text, "utf8"), sha256: sha256(text) });
    console.log(`[fetch] ${name} ${Buffer.byteLength(text, "utf8")} bytes`);
  }
  console.log(JSON.stringify({ outDir, files }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
