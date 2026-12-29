# build-info

入口为 `build-info.mjs`,在构建期生成站点信息并注入 `__SITE_BUILD_INFO__`。

从根目录 `data/meta/build.json` 读取 `generatedAt`,输出 `updatedAt` 与 `updatedAtText`(格式 `yyyy-MM-dd HH:mm:ss (UTC)`);数据元信息缺失时使用构建时间。同时输出仓库与数据来源链接。

`updatedAtText` 与今日基址日期 `dataDateText` 分离;今日基址日期由数据处理流程生成并在运行时加载。
