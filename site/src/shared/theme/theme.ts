/**
 * 主题偏好: system 跟随系统,light 亮色,dark 暗色。
 * 实际生效主题必定解析为 light 或 dark 之一。
 */

import { loadSafe, saveDual } from "../storage/safe-storage.ts";
import { STORAGE_KEYS } from "../storage/keys.ts";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

const THEME_KEY = STORAGE_KEYS.theme;

export function loadThemePreference(): ThemePreference {
  const value = loadSafe<string>(THEME_KEY, "system");
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function saveThemePreference(preference: ThemePreference): void {
  saveDual(THEME_KEY, preference);
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === "light" || preference === "dark") return preference;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "light";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyTheme(preference: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(preference);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
  }
  return resolved;
}

export function subscribeSystemTheme(onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const listener = () => onChange();
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}