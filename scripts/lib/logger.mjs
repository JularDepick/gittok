/* 统一脚本日志格式,调试信息仅在 --debug 下输出。 */
export function createLogger(scope, { debug = false } = {}) {
  const prefix = `[${scope}]`;
  return {
    debugEnabled: debug,
    info(message) {
      console.log(`${prefix} ${message}`);
    },
    debug(message) {
      if (debug) console.log(`${prefix} [debug] ${message}`);
    },
    error(message) {
      console.error(`${prefix} ${message}`);
    },
  };
}
