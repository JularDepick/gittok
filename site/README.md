# gitok site

独立纯前端静态页面工程,使用 pnpm + Nuxt.js 构建。工程源码性内容统一放在 `src/`,辅助脚本放在 `scripts/`,构建产物输出到 `dist/`。

站点只保留面向用户的核心功能:发现栏与分类栏、首页信息流、搜索、我的、创作者页、详情弹层。不包含面向 Agent 的接入页面与相关入口文件,也不包含商品展示预览图与自托管字体。

## 目录结构

```text
site/
├── package.json             # 工程配置与脚本
├── nuxt.config.ts           # Nuxt 配置(静态生成、相对路径、srcDir)
├── tsconfig.json            # TypeScript 配置(含 Nuxt 生成类型)
├── scripts/                 # 工程辅助脚本
│   ├── clean-dist.mjs       # 构建前清空 dist/
│   └── finalize-dist.mjs    # 将 Nitro 的 dist/public 提升到 dist/ 根
├── src/
│   ├── app.vue              # Nuxt 根组件(提供 #root 挂载点)
│   ├── app/                 # React 应用装配层
│   │   ├── main.tsx         # mountApp 入口
│   │   ├── App.tsx          # 应用根组件(状态编排与视图组合)
│   │   ├── types.ts         # 应用级导航类型
│   │   └── components/      # 应用壳(顶栏、页脚、底部导航、频道抽屉)
│   ├── features/            # 业务功能模块(按用户可见功能内聚)
│   │   ├── feed/            # 发现栏与分类栏、首页信息流
│   │   │   ├── components/  # FeedView、FeedVirtualList、FeedCard、ChannelNav 等
│   │   │   ├── hooks/       # use-feed-grid、use-responsive-cols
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
│   │   ├── model/           # 展示模型(feed.ts、user.ts)
│   │   ├── providers/       # provider 实例与数据来源登记表(registry.ts)
│   │   ├── adapters/        # 适配层(按 provider 兼容格式创建适配器)
│   │   ├── feed/            # 列表与详情载荷读取、分片与整表 Worker
│   │   └── user/            # 用户数据 localStorage 读写
│   ├── shared/              # 通用能力(与业务无关)
│   │   ├── cache/           # IndexedDB 文本缓存
│   │   ├── motion/          # FLIP 动画
│   │   ├── storage/         # localStorage 安全封装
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
| Hook | `useXxx` 的 kebab-case `.ts`,如 `use-feed-grid.ts` |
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
- **provider 兼容格式**: 适配层支持的数据格式,类似 LLM API 的兼容格式概念。当前仅支持 `gitok` 格式。
- **gitok 格式**: 上游站点的数据格式,也是本站默认的 provider 兼容格式。
- **数据来源登记表**: 开发期代码,列出可用的 provider,并为每个 provider 标注其 provider 兼容格式。
- **适配层**: 位于前端展示与 provider 之间,按 provider 兼容格式选择适配器,把 provider 数据转换为前端展示模型。

## 数据源适配层

- `src/data/providers/types.ts`: `Provider`、`ProviderFormat`、`ProviderEntry` 类型定义。
- `src/data/providers/upstream-pages.ts`: 上游 Pages 站点 provider,按 gitok 格式提供原始数据,默认地址 `https://chestnuts-sisyphus.github.io/gittok`。
- `src/data/providers/registry.ts`: 数据来源登记表,开发期维护的 provider 清单,每项标注兼容格式;当前登记上游 Pages 站点一个 provider。
- `src/data/adapters/types.ts`: `SiteAdapter` 适配接口。
- `src/data/adapters/gitok.ts`: gitok 格式适配器,把 gitok 格式归一化为前端展示模型。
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

`pnpm build` 依次执行清空 `dist/`、`nuxt generate`、整理产物到 `dist/` 根目录。产物入口为 `dist/index.html`。

## 相对路径

`app.baseURL`、`app.cdnURL` 与 `vite.base` 均为 `./`;构建产物中的脚本与样式引用都是相对路径,可部署到任意站点的子路径下。

## 主题

站点提供亮色(白色系)与暗色两套主题。“我的 -> 设置”可调整主题色:跟随系统(默认)、亮色、暗色;跟随系统按 `prefers-color-scheme` 解析为亮色或暗色,并在系统外观变化时自动切换。主题偏好保存在本地 `localStorage`。

## 本地数据

“我的”页面的喜欢、收藏、关注等个人数据沿用上游的本地存储实现;首页列表与详情分片使用 IndexedDB 做同日缓存。
