/* 标准化命令行参数解析与脚本错误收口。 */
import process from "node:process";
import { parseArgs } from "node:util";

export function parseCliArgs(argv, options) {
  const args = [...argv];
  while (args[0] === "--") args.shift();
  try {
    const { values, positionals } = parseArgs({ args, options, strict: true, allowPositionals: false });
    if (positionals.length > 0) throw new Error(`意外的位置参数: ${positionals.join(" ")}`);
    return values;
  } catch (error) {
    throw new Error(`参数解析失败: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function runCli(scope, main) {
  Promise.resolve()
    .then(main)
    .catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[${scope}] 错误: ${message}`);
      if (process.argv.includes("--debug") && error instanceof Error && error.stack) console.error(error.stack);
      process.exitCode = 1;
    });
}
