import { createBuildInfo } from "./scripts/build-info.mjs";

const buildInfo = createBuildInfo();

type RollupWarning = { code?: string; id?: string; message: string };
type RollupWarn = (warning: RollupWarning) => void;

/* 仅忽略 lucide-react 的模块级指令警告与 Nitro 在 Windows 下 file URL 缓存驱动的已知误报。 */
function isHandledRollupWarning(warning: RollupWarning): boolean {
  if (warning.code === "MODULE_LEVEL_DIRECTIVE") {
    return `${warning.id ?? ""} ${warning.message}`.includes("lucide-react");
  }
  if (warning.code === "UNRESOLVED_IMPORT") {
    return (warning.id ?? "").includes("nitro-internal-virtual/storage") && warning.message.includes("cache-driver.js");
  }
  return false;
}

/* 保留 Vite 默认过滤项,只补充上述已确认的警告。 */
function onViteWarning(warning: RollupWarning, warn: RollupWarn): void {
  if (["CIRCULAR_DEPENDENCY", "THIS_IS_UNDEFINED"].includes(warning.code ?? "")) return;
  if (isHandledRollupWarning(warning)) return;
  warn(warning);
}

/* 保留 Nitro 默认过滤项,只补充上述已确认的警告。 */
function onNitroWarning(warning: RollupWarning, warn: RollupWarn): void {
  if (["CIRCULAR_DEPENDENCY", "EVAL"].includes(warning.code ?? "")) return;
  if (warning.message.includes("Unsupported source map comment")) return;
  if (isHandledRollupWarning(warning)) return;
  warn(warning);
}

export default defineNuxtConfig({
  ssr: false,
  srcDir: "src/",
  pages: false,
  compatibilityDate: "2025-01-01",
  css: ["~/styles/main.css"],
  app: {
    baseURL: "./",
    cdnURL: "./",
    buildAssetsDir: "assets/",
    head: {
      title: "Gittok — 浏览 GitHub 好项目",
      htmlAttrs: { lang: "zh-CN" },
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1.0, viewport-fit=cover" },
        {
          name: "description",
          content: "Gittok 是用中文浏览 GitHub 开源项目的发现与收藏站点，提供推荐、热门、每日、分类与搜索，帮助你快速找到值得关注的项目并管理喜欢、收藏与关注。",
        },
        { name: "keywords", content: "Gittok,GitHub,开源项目,项目发现,中文推荐,热门项目,AI 工具,创意项目,项目收藏" },
        { name: "robots", content: "index, follow, max-image-preview:large" },
        { name: "theme-color", content: "#16122a", media: "(prefers-color-scheme: dark)" },
        { name: "theme-color", content: "#ffffff", media: "(prefers-color-scheme: light)" },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "Gittok" },
        { property: "og:locale", content: "zh_CN" },
        { property: "og:url", content: "https://julardepick.github.io/gittok/" },
        { property: "og:title", content: "Gittok — 浏览 GitHub 好项目" },
        {
          property: "og:description",
          content: "用中文浏览 GitHub 开源项目，按推荐、热门、每日与分类发现好项目，并管理喜欢、收藏与关注。",
        },
        { property: "og:image", content: "https://julardepick.github.io/gittok/repo-assets/images/repository-open-graph.png" },
        { property: "og:image:alt", content: "Gittok — 浏览 GitHub 好项目" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: "Gittok — 浏览 GitHub 好项目" },
        {
          name: "twitter:description",
          content: "用中文浏览 GitHub 开源项目，按推荐、热门、每日与分类发现好项目，并管理喜欢、收藏与关注。",
        },
        { name: "twitter:image", content: "https://julardepick.github.io/gittok/repo-assets/images/repository-open-graph.png" },
      ],
      link: [
        { rel: "icon", type: "image/svg+xml", href: "./favicon.svg" },
        { rel: "canonical", href: "https://julardepick.github.io/gittok/" },
      ],
    },
  },
  nitro: {
    static: true,
    output: { dir: "dist" },
    /* 站点使用 hash 路由,不生成 SPA 回退页。 */
    prerender: { ignore: ["/200.html", "/404.html"] },
    rollupConfig: { onwarn: onNitroWarning },
  },
  vite: {
    base: "./",
    build: {
      rollupOptions: { onwarn: onViteWarning },
    },
    define: {
      __SITE_BUILD_INFO__: JSON.stringify(buildInfo),
    },
    /* .tsx 由 React JSX 运行时编译,禁用 Nuxt 默认对 .tsx 的 Vue JSX 转换。 */
    vueJsx: {
      exclude: [/\.[jt]sx$/],
    },
    plugins: [
      {
        name: "gittok-react-jsx",
        enforce: "post",
        config() {
          return {
            esbuild: {
              include: /\.[jt]sx?$/,
              jsx: "automatic",
              jsxImportSource: "react",
            },
          };
        },
      },
    ],
  },
});
