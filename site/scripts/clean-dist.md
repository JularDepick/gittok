# clean-dist

入口为 `clean-dist.mjs`,站点构建前清理中间产物。默认保留 `site/dist/` 供增量构建复用;传入 `--clean` 时清空 `dist/`,避免旧哈希文件残留。
