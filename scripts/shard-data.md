# shard-data

入口为 `shard-data.mjs`,读取上游原始数据并生成站点使用的分片、索引、元数据与统计。

## 参数

|:---:|:---|
| `--input <目录>` | 上游原始数据目录,默认 `upstream-data` |
| `--output <目录>` | 输出目录,默认 `data`,目录名需以 `data` 结尾或使用 `--force` |
| `--page-size <数量>` | 单页项目数上限,默认 `100` |
| `--page-max-bytes <字节>` | 单页字节上限,默认 `204800` |
| `--source-url <地址>` | 写入元数据的数据来源地址 |
| `--force` | 允许输出目录不以 `data` 结尾 |
| `--debug` | 输出调试信息 |

## 日期来源

`dataDateText` 表示今日基址日期,格式为 `yyyy-MM-dd(UTC)`;优先读取上游显式全局日期字段 `date`、`generatedAt`、`snapshotDate`,若无则取项目 `ts` 或 `pushedAt` 的最大有效 UTC 日期,若仍无则取分片处理流程当天的 UTC 日期。该值写入 `data/manifest.json`、`data/meta/build.json` 与 `data/stats/summary.json`。

`generatedAt` 是本站分片处理时间,与 `dataDateText` 职责不同。
