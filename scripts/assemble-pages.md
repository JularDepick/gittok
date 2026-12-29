# assemble-pages

入口为 `assemble-pages.mjs`,将站点构建产物与数据目录整合为 Pages 部署包。

## 参数

|:---:|:---|
| `--site-dist <目录>` | 站点构建产物目录,默认 `site/dist` |
| `--data <目录>` | 数据目录,默认 `data` |
| `--out <目录>` | 输出目录,默认 `pages`,目录名需以 `pages` 结尾或使用 `--force` |
| `--force` | 允许输出目录不以 `pages` 结尾 |
| `--debug` | 输出站点产物与数据目录路径 |

组装前会检查站点入口与数据清单;组装后校验 `data/manifest.json`。
