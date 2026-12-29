/* 子进程调用与日志落盘,debug 控制台仅输出带前缀的有效行。 */
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { StringDecoder } from "node:string_decoder";

const ANSI_PATTERN = /\x1b\[[0-9;]*m/g;

function stripAnsi(value) {
  return value.replace(ANSI_PATTERN, "");
}

export function pnpmInvocation(args) {
  const display = ["pnpm", ...args].join(" ");
  if (process.platform === "win32") {
    return { command: process.env.ComSpec || "cmd.exe", args: ["/d", "/s", "/c", "pnpm", ...args], display };
  }
  return { command: "pnpm", args, display };
}

export async function runLoggedCommand({ command, args, cwd, logPath, logger, label = "", name = "", display }) {
  const debug = logger.debugEnabled;
  logger.debug(`执行 ${display ?? [command, ...args].join(" ")}`);
  await mkdir(path.dirname(logPath), { recursive: true });
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
      shell: false,
    });
    const raw = [];
    const buffers = { stdout: "", stderr: "" };
    const decoders = { stdout: new StringDecoder("utf8"), stderr: new StringDecoder("utf8") };
    const emitLine = (line) => {
      const cleaned = stripAnsi(line).replace(/\r$/, "");
      if (!cleaned.trim() || cleaned.startsWith("$ ")) return;
      logger.debug(label ? `[${label}] ${cleaned}` : cleaned);
    };
    const consume = (key, text, end = false) => {
      if (!debug || !text) return;
      buffers[key] += text;
      let index;
      while ((index = buffers[key].indexOf("\n")) >= 0) {
        const line = buffers[key].slice(0, index);
        buffers[key] = buffers[key].slice(index + 1);
        emitLine(line);
      }
      if (end && buffers[key]) {
        emitLine(buffers[key]);
        buffers[key] = "";
      }
    };
    for (const key of ["stdout", "stderr"]) {
      child[key].on("data", (chunk) => {
        raw.push(chunk);
        consume(key, decoders[key].write(chunk));
      });
      child[key].on("end", () => {
        consume(key, decoders[key].end(), true);
      });
    }
    let done = false;
    const finish = async (error, code) => {
      if (done) return;
      done = true;
      try {
        const logText = stripAnsi(Buffer.concat(raw).toString("utf8")).replace(/\r\n/g, "\n").trim();
        await writeFile(logPath, logText ? `${logText}\n` : "", "utf8");
      } catch (logError) {
        reject(logError instanceof Error ? logError : new Error(String(logError)));
        return;
      }
      if (error) reject(error);
      else if (code === 0) resolve();
      else reject(new Error(`${name || label || "命令"} 失败 (exit code ${code}), 日志: ${path.relative(cwd, logPath)}`));
    };
    child.on("error", (error) => {
      void finish(error, null);
    });
    child.on("close", (code) => {
      void finish(null, code);
    });
  });
}
