import { mountApp } from "../app/main.tsx";

/* Nuxt 仅作构建壳,应用本体由迁移来的 React 页面接管。 */
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook("app:mounted", () => {
    const root = document.getElementById("root");
    if (root) void mountApp(root);
  });
});
