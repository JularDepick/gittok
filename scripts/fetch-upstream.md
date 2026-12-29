# fetch-upstream

入口为 `fetch-upstream.mjs`,下载上游在线数据到原始目录。

## 参数

|:---:|:---|
| `--out <目录>` | 输出目录,默认 `upstream-data` |
| `--base <地址>` | 上游站点地址,默认 `https://chestnuts-sisyphus.github.io/gittok/` |
| `--debug` | 输出请求地址、文件大小与校验值 |

下载文件为 `feed.json`、`feed-head.json`、`feed-details.json`;单文件失败最多重试三次。
