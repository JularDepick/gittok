# build-release-pages

入口为 `build-release-pages.mjs`,由根目录 `pnpm build` 调用;按 CI 流程在本地串联数据下载、分片生成、site 构建、Pages 组装与校验,最终复制到 `release/pages/`。

## 前置条件

`site/` 依赖必须预先安装(CI 在调用构建步骤之前执行 `pnpm --dir site install --frozen-lockfile`,本地首次运行前也需先执行该命令)。

## 参数

|:---:|:---|
| `--debug` | 同步输出调试信息与子进程日志,阶段日志仍保存在 `build/logs/` |
| `--cache-first` | 仅开发者本地调试使用,CI 不得使用;当 `build/upstream-data/` 已包含 `feed.json`、`feed-head.json`、`feed-details.json` 时保留该目录,跳过下载上游数据步骤,直接沿用本地数据 |

## 产物与日志

构建目录为 `build/`,阶段日志按 `01-fetch-upstream.log` 至 `05-verify-pages.log` 排列;缓存命中时跳过下载阶段,阶段编号仍连续显示。最终 Pages 包复制到 `release/pages/`。

构建期间会在仓库根临时建立 `data` 链接供站点构建读取元信息,结束或异常时移除;缓存命中模式下会先清理上次中断残留的链接或目录。
| `--clean` | 透传给 site 构建,清理 `site/dist/` 并执行全量重建 |
阶段日志按 `01-fetch-upstream.log` 至 `05-verify-pages.log` 排列;缓存命中时跳过下载阶段,阶段编号仍连续显示。site 构建默认增量,传入 `--clean` 时全量重建。
