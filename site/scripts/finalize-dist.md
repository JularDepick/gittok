# finalize-dist

入口为 `finalize-dist.mjs`,将 Nitro 的 `dist/public` 内容提升到 `site/dist/` 根目录,并移除 `nitro.json`。

脚本会向入口 `index.html` 的 Nuxt 挂载点注入 `noscript` 语义介绍,供不执行脚本的爬虫读取正文摘要;浏览器正常渲染时不会重复展示。

脚本无参数,输出 `[finalize-dist] 产物已整理到 site/dist`。
