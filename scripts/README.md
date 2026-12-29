# 数据处理与发布脚本

本目录集中存放上游数据下载、分片生成、Pages 组装与校验脚本。根 `package.json` 的 `build` 与 `start` 是两个常用入口;各脚本的参数、产物与职责见对应文档。

## 索引

|:---:|:---|
| [build-release-pages.md](./build-release-pages.md) | 本地一键发布编排,串联下载、分片、site 构建、组装与校验 |
| [fetch-upstream.md](./fetch-upstream.md) | 下载上游在线数据到原始目录 |
| [shard-data.md](./shard-data.md) | 从上游数据生成项目/分类/详情分片、索引与元数据 |
| [assemble-pages.md](./assemble-pages.md) | 将站点产物与数据目录组装为 Pages 包 |
| [verify-pages.md](./verify-pages.md) | 校验 Pages 包入口、资源与数据清单 |
| [lib/README.md](./lib/README.md) | 共享命令行、日志、格式化、文件检查、路径与子进程工具 |

## 通用约定

- 依赖安装由 CI 或开发者预先完成,本目录脚本不安装依赖。
- 常规模式只输出阶段进度与汇总;传入 `--debug` 时同步输出调试信息与子进程日志,完整阶段日志保存在 `build/logs/`。
- `--cache-first` 仅用于开发者本地调试,CI 工作流不得使用。

## 目录结构

```text
scripts/
├── README.md                  # 本索引
├── build-release-pages.mjs    # 本地一键编排
├── fetch-upstream.mjs         # 上游数据下载
├── shard-data.mjs             # 数据分片生成
├── assemble-pages.mjs         # Pages 包组装
├── verify-pages.mjs           # Pages 包校验
└── lib/                       # 共享工具(详见 lib/README.md)
```
- `--clean` 透传给 site 构建执行全量重建,CI 默认使用增量构建。
