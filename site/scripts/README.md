# site 工程脚本

本目录存放站点构建与本地静态服务的工程脚本,参数与职责见对应文档。

## 索引

|:---:|:---|
| [build-info.md](./build-info.md) | 构建期站点信息注入 |
| [clean-dist.md](./clean-dist.md) | 构建前清空产物目录 |
| [finalize-dist.md](./finalize-dist.md) | 整理 Nitro 产物并注入静态介绍 |
| [start-dist.md](./start-dist.md) | 本地静态服务 |

## 目录结构

```text
scripts/
├── README.md            # 本索引
├── build-info.mjs       # 构建期站点信息
├── clean-dist.mjs       # 清空 dist/
├── finalize-dist.mjs    # 整理产物
└── start-dist.mjs       # 本地静态服务
```
| [incremental-build.md](./incremental-build.md) | 默认增量构建与全量重建入口 |
├── incremental-build.mjs  # 默认增量构建
