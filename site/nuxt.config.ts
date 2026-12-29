import { createBuildInfo } from "./scripts/build-info.mjs";

const buildInfo = createBuildInfo();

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
      title: "Gitok — 浏览 GitHub 好项目",
      htmlAttrs: { lang: "zh-CN" },
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1.0, viewport-fit=cover" },
        { name: "description", content: "Gitok — 用中文浏览 GitHub 好项目 · 推荐 · 分类 · 搜索" },
      ],
      link: [{ rel: "icon", type: "image/svg+xml", href: "./favicon.svg" }],
    },
  },
  nitro: {
    static: true,
    output: { dir: "dist" },
  },
  vite: {
    base: "./",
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
