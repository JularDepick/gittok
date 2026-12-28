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
      title: "GitTok — 刷 GitHub 好项目",
      htmlAttrs: { lang: "zh-CN" },
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1.0, viewport-fit=cover" },
        { name: "description", content: "GitTok — 用中文刷 GitHub 好项目 · AI 推荐 · 大牛动态 · 搜索" },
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
