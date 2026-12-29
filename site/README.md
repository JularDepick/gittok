# gittok site

独立纯前端静态页面工程,使用 pnpm + Nuxt 构建。工程源码性内容统一放在 `src/`,辅助脚本放在 `scripts/`,构建产物输出到 `dist/`。

站点只保留面向用户的核心功能:发现栏与分类栏、首页项目列表、搜索、我的、创作者页、详情弹层。不包含面向 Agent 的接入页面与相关入口文件,也不包含商品展示预览图与自托管字体。

## 目录结构

```text
site/
├── package.json             # 工程配置与脚本
├── nuxt.config.ts           # Nuxt 配置(静态生成、相对路径、srcDir)
├── tsconfig.json            # TypeScript 配置(含 Nuxt 生成类型)
├── scripts/                 # 工程辅助脚本(详见 scripts/README.md)
├── src/
│   ├── app.vue              # Nuxt 根组件(提供 #root 挂载点)
│   ├── app/                 # React 应用装配层
│   │   ├── main.tsx         # mountApp 入口
│   │   ├── App.tsx          # 应用根组件(状态编排与视图组合)
│   │   ├── navigation.ts    # 应用级导航登记表
│   │   ├── types.ts         # 应用级导航类型
│   │   └── components/      # 应用壳(顶栏、页脚、底部导航、频道抽屉)
│   ├── features/            # 业务功能模块(按用户可见功能内聚)
│   │   ├── projects/        # 发现栏与分类栏、首页项目列表
│   │   │   ├── components/  # ProjectListView、VirtualProjectList、ProjectCard、ChannelNav 等
│   │   │   ├── hooks/       # use-project-grid、use-responsive-cols
│   │   │   └── model/       # 频道轴、频道策略、推荐、相似度、过滤、排序、分区、布局
│   │   ├── detail/          # 详情弹层
│   │   │   ├── components/  # DetailOverlay、CardDetail、DeepReadSlot
│   │   │   ├── hooks/       # use-detail-open、use-idle-detail-prefetch
│   │   │   └── motion/      # 开合飞行动画
│   │   ├── search/          # 搜索
│   │   │   ├── components/  # SearchView
│   │   │   └── model/       # weightedSearch
│   │   ├── me/              # 我的(喜欢、收藏、关注、数据备份)
│   │   │   ├── components/  # MeView
│   │   │   ├── hooks/       # use-user-backup
│   │   │   └── model/       # 备份导出与合并
│   │   └── creator/         # 创作者页
│   │       └── components/  # CreatorView、CreatorPage
│   ├── data/                # 数据访问层
│   │   ├── model/           # 展示模型(project.ts、project-data.ts、user.ts)
│   │   ├── providers/       # provider 实例与数据来源登记表(registry.ts、site-data.ts)
│   │   ├── adapters/        # 适配层(按 provider 兼容格式创建适配器)
│   │   ├── details/         # 详情分片读取与解析
│   │   └── user/            # 用户数据 localStorage 与 IndexedDB 状态迁移
│   ├── shared/              # 通用能力(与业务无关)
│   │   ├── build-info.ts    # 构建期注入的更新时间与来源链接
│   │   ├── cache/           # IndexedDB 文本缓存
│   │   ├── motion/          # FLIP 动画
│   │   ├── storage/         # localStorage 安全封装与 IndexedDB 封装
│   │   ├── theme/           # 主题偏好与跟随系统
│   │   └── ui/              # ErrorBoundary、图标门面、GitHub 头像
│   ├── plugins/
│   │   └── react.client.ts  # 客户端挂载迁移来的 React 应用
│   ├── styles/              # 站点样式(字体使用浏览器可用字体)
│   └── public/              # 静态资源(favicon)
└── dist/                    # 静态构建产物
```

## 命名规则

|:---:|:---|
| React 组件 | PascalCase `.tsx`,文件名与导出组件同名 |
| Hook | `useXxx` 的 kebab-case `.ts`,如 `use-project-grid.ts` |
| 其余 TypeScript 模块 | kebab-case `.ts` |
| 目录 | 小写 kebab-case,按分层或领域命名 |
| 模块入口 | `app/main.tsx`、`app/App.tsx`、`data/adapters/index.ts` |
| Nuxt 约定文件 | `app.vue`、`plugins/*.client.ts` 保持框架约定 |

## 分层与依赖方向

- `app/`:应用装配层,只做状态编排与视图组合。
- `features/`:业务功能模块,内部按 `components/` `hooks/` `model/` 组织;组件只依赖同特性的 model/hook 与下层模块。
- `data/`:数据访问与展示模型;`providers/` 是数据来源实例与登记表,`adapters/` 是适配层。
- `shared/`:通用能力,不依赖任何业务模块。

依赖方向为 `app -> features -> data/shared`,`data -> data/model`,`shared` 不依赖上层。展示层只经 `getAdapter()` 取数。

## React JSX 编译

站点由 Nuxt 承载外壳、React 渲染应用本体。Nuxt 默认对 `.tsx` 应用 Vue JSX 转换,会把 JSX 编译成 Vue VNode;本工程在 `nuxt.config.ts` 中:

- `vite.vueJsx.exclude` 排除 `.tsx` 的 Vue JSX 转换;
- `gittok-react-jsx` 插件确保 esbuild 以 React 自动 JSX 运行时编译 `.tsx`。

新增 `.tsx` 组件无需额外配置,保持 React JSX 写法即可。

## 术语规范

- **provider**: 适配层接受的数据来源实例,包含数据来源标识、兼容格式与取数方法。
- **provider 兼容格式**: 适配层支持的数据格式,类似 LLM API 的兼容格式概念。当前仅支持 `gittok` 格式。
- **gittok 格式**: 项目卡片数据结构与字段约定。
- **数据来源登记表**: 开发期代码,列出可用的 provider,并为每个 provider 标注其 provider 兼容格式;当前登记同站静态数据 provider。
- **适配层**: 位于前端展示与 provider 之间,按 provider 兼容格式选择适配器,把 provider 数据转换为前端展示模型。

## 数据源适配层

- `src/data/providers/types.ts`: `Provider`、`ProviderFormat`、`ProviderEntry` 类型定义。
- `src/data/providers/site-data.ts`: 同站静态数据 provider,按相对路径 `./data/` 读取清单、项目索引、分类索引、项目分片、分类分片与详情分片。
- `src/data/providers/registry.ts`: 数据来源登记表,开发期维护的 provider 清单,每项标注兼容格式;当前登记同站静态数据一个 provider。
- `src/data/model/project-data.ts`: 清单、项目索引、分类索引与分片元数据类型。
- `src/data/adapters/types.ts`: `SiteAdapter` 适配接口。
- `src/data/adapters/gittok.ts`: gittok 格式适配器,把 gittok 格式归一化为前端展示模型。
- `src/data/adapters/index.ts`: 从登记表解析 provider 并创建对应格式的适配器,提供 `getAdapter`、`setAdapter`、`selectProvider`。

展示层只调用适配层接口,不直接访问具体数据源地址。

## 字体

站点不分发字体文件,字体全部从浏览器可用字体中选择采用(系统字体栈)。

## 开发

```bash
pnpm install
pnpm dev
```

## 构建

```bash
pnpm build
```

`pnpm build` 默认做增量构建:源码与构建信息未变化时复用 `dist/`,变化时重建并整理产物到 `dist/` 根目录。产物入口为 `dist/index.html`。传入 `--clean` 或运行 `pnpm build:clean` 时清空 `dist/` 并全量重建。

## 启动

```bash
pnpm start
```

`pnpm start` 仅启动本地 Node 静态服务托管已构建的 `dist/`(不触发构建;默认监听 `0.0.0.0:61229`,可用 `PORT` 与 `HOST` 环境变量覆盖,本地访问 `http://127.0.0.1:61229`)。

脚本参数与启动输出说明见 [site/scripts/README.md](./scripts/README.md)。

站点运行期需要同目录的 `data/`。本地静态服务通过标准标志 `--path <目录>` 或 `--path=<目录>` 指定 `index.html` 所在目录;相对路径以当前工作目录为基址(例如在 `site/` 下传 `--path ../dist`,在仓库根传 `--path release/pages`)。预览完整部署包时,先在仓库根目录运行 `pnpm build`,再运行根目录 `pnpm start`。

## 数据加载

- 运行期只通过相对路径 `./data/` 读取同站数据,不请求上游站点。
- 首屏读取 `data/projects/featured.json` 与 `data/indexes/projects.json`;项目列表按虚拟窗口渲染,窗口外仅预加载约 800px。
- 滚动接近当前列表末尾时,按 `data/indexes/projects.json` 顺序加载 `data/projects/pages/` 下的项目分片。
- 分类频道通过 `data/indexes/categories.json` 与 `data/categories/<key>/pages/` 加载对应分类分片。
- 搜索与其他频道在需要时按需加载全部项目分片;详情通过 `data/details/<owner>/<name>.json` 单卡分片读取。
- 完整部署包由仓库根目录脚本将 `site/dist/` 与分片数据组装进 `release/pages/`;`site/` 构建产物本身不包含数据。

## 路由与参数

站点使用哈希路由:`#/home`、`#/search`、`#/me`;未匹配的路由回退到首页无参默认态。每个路由只读取自己需要的查询参数,其余参数忽略;参数无效时回退到该路由的无参默认值。

|:---:|:---|
| 路由 | 参数与默认值 |
| 首页 | `?tab=<频道>`;默认 `recommended` |
| 我的 | `?tab=<子视图>`;默认 `liked` |
| 搜索 | `?search=<搜索词>`;默认空;无左侧导航栏 |

## 构建期信息

页面底部显示更新时间、仓库地址、数据来源与项目数量。更新时间在构建时从 `data/meta/build.json` 的 `generatedAt` 注入,格式为 `yyyy-MM-dd HH:mm:ss (UTC)`;数据元信息缺失时使用构建时间。

「每日」栏目标题后的日期来自今日基址日期 `dataDateText`,由数据处理流程从上游数据日期标注计算并写入 `data/manifest.json` 与 `data/meta/build.json`,格式为 `yyyy-MM-dd(UTC)`,site 壳在运行时动态读取并展示为 `每日 yyyy-MM-dd`;站点构建时间与数据处理时间相互独立。

## 搜索引擎优化

`site/nuxt.config.ts` 配置中文标题、描述、关键词、抓取指令、主题色、规范链接与 Open Graph/Twitter 社交卡片,规范链接和社交卡片地址按 GitHub Pages 站点 `https://julardepick.github.io/gittok/` 设置。

`src/public/robots.txt` 与 `src/public/sitemap.xml` 会随站点构建输出到产物根目录;构建整理流程向入口 `index.html` 的挂载点注入 `noscript` 语义介绍,供不执行脚本的爬虫读取正文摘要,浏览器正常渲染时不会重复展示。

校验脚本同时检查 `robots.txt` 与 `sitemap.xml`。

## 相对路径

`app.baseURL`、`app.cdnURL` 与 `vite.base` 均为 `./`;构建产物中的脚本与样式引用都是相对路径,可部署到任意站点的子路径下。

## 主题

站点提供亮色(白色系)与暗色两套主题。“我的 -> 设置”可调整主题色:跟随系统(默认)、亮色、暗色;跟随系统按 `prefers-color-scheme` 解析为亮色或暗色,并在系统外观变化时自动切换。主题偏好保存在本地 `localStorage`。

## 浏览器存储

浏览器存储按数据体量分层,所有数据键统一使用 `gittok:` 前缀:

- `localStorage`: 简短配置与索引/指针数据,例如主题偏好、偏好设置、点赞/点踩 repo 列表、收藏夹元数据与 repo 列表、关注列表。
- `IndexedDB`: 中大体量数据,数据库 `gittok-db`,对象仓库 `gittok:cache`(项目与详情文本缓存)、`gittok:data`(喜欢与收藏夹的卡片快照、恢复前备份)与 `gittok:user`(会增长的已读/曝光记录与交互记录)。

旧版 `gitok:*`、`gittok-*` 与 `os-feed-*` 键会在启动时迁移到 `gittok:*`,旧 `gitok-db` IndexedDB 数据会迁移到 `gittok-db` 并删除旧库,旧反馈/收藏夹中的快照会迁移到新的 IndexedDB 对象仓库。`seen` 与 `interactions` 会在启动时从 localStorage 一次性迁移到 `gittok:user`,迁移成功后清理旧 localStorage 键;IndexedDB 不可用时保留 localStorage 降级。备份文件会导出这两类行为数据,导入时同时兼容新版的 `userState` 字段、旧版 `gitok` 与旧版 localStorage 键字符串。

## 数据构建与 Pages 部署

每日 UTC 00:00 由 `.github/workflows/deploy-pages.yml` 执行一次构建与发布,不配置推送触发;也可以在 Actions 页面手动运行该工作流。

- `build/`: 本地一键构建的工作区,包含上游原始数据、分片数据、站点构建副本、Pages 包与阶段日志。
- `release/pages/`: 本地一键构建的最终 Pages 部署包。
- `site/`: 站点源码;`site/dist/` 为站点构建产物。
- 定时工作流仍使用根目录 `upstream-data/`、`data/` 与 `pages/` 作为临时产物路径。

本地执行完整构建:

```bash
pnpm build
pnpm start
```

根目录 `pnpm build` 要求已预先安装 `site/` 依赖(CI 在调用构建步骤前执行 `pnpm --dir site install --frozen-lockfile`),本地首次运行前也需先执行该安装命令;构建编排会清理 `build/` 后依次执行上游数据下载、分片生成、site 构建、Pages 组装与校验,最终复制到 `release/pages/`。site 构建默认增量,传入 `--clean` 可透传至 site 执行全量重建。阶段日志保存在 `build/logs/`,传入 `--debug` 时同步输出到控制台;完整脚本参数与职责见仓库根目录的 [scripts/README.md](../scripts/README.md)。

开发者本地调试可在根构建传入 `--cache-first` 沿用本地已下载的上游数据;CI 工作流不得使用该标志,参数细节见 [build-release-pages.md](../scripts/build-release-pages.md)。

Pages 部署包以自身目录为根目录,站点运行期通过相对路径 `./data/` 读取同站数据。

工作流使用严格 shell,任一步命令失败即停止,后续步骤与部署 job 不会执行;上传前还会校验 `pages/` 的入口、数据清单与关键索引文件。

组装完成后可在仓库根目录运行 `pnpm start` 预览 `release/pages/`。
