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
        { name: "description", content: "Gittok — 用中文浏览 GitHub 好项目 · 推荐 · 分类 · 搜索" },
      ],
      link: [{ rel: "icon", type: "image/svg+xml", href: "./favicon.svg" }],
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
