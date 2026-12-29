# incremental-build

入口为 `incremental-build.mjs`,由 `pnpm --dir site build` 调用。默认按源码与构建信息指纹做增量构建;指纹未变化且 `site/dist/` 存在时直接复用,避免重复执行 `nuxt generate`。

## 参数

|:---:|:---|
| `--clean` | 清理 `site/dist/` 并执行全量构建 |
| `--debug` | 输出当前构建指纹 |

`pnpm --dir site build:clean` 等效于传入 `--clean`。根目录构建 `pnpm build --clean` 会把该标志透传给 site 构建;传入 `--cache-first` 可同时沿用本地已下载的上游数据。

## 指纹范围

指纹覆盖 `site/src/`、`site/package.json`、`site/pnpm-lock.yaml`、`site/nuxt.config.ts`、`site/scripts/` 下构建脚本与根目录 `data/meta/build.json`。
